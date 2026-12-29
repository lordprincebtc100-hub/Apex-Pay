"""Sandbox browser handoff: OIDC authorization-code/PKCE, token-free session cookie."""
import base64
import hashlib
import html
import os
import secrets
from urllib.parse import urlencode, parse_qs, urlparse
from uuid import UUID
import httpx
import jwt
from fastapi import Request, HTTPException
from starlette.responses import HTMLResponse, RedirectResponse
from starlette.middleware.sessions import SessionMiddleware
from .money import quote
from .store import Conflict, Missing
from .tink import ProviderError

def esc(value): return html.escape(str(value),quote=True)
def page(title,body):
    return HTMLResponse(f"""<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>{esc(title)} | Apex-Pay</title>
<style>body{{background:#f4f5f9;font:16px system-ui;color:#19243b;margin:0}}main{{max-width:560px;margin:40px auto;padding:24px;background:white;border-radius:16px}}button,input{{font:inherit;padding:12px;border-radius:8px;border:1px solid #aaa}}button,a.action{{background:#263e89;color:#fff;padding:12px;border-radius:8px;display:inline-block;text-decoration:none}}label{{display:block;margin:12px 0}}.notice{{background:#fff4ce;padding:12px;border-radius:8px}}a{{color:#263e89}}</style></head><body><main><h1>Apex-Pay</h1>
<p class="notice">UK–Nigeria integration sandbox. No real money or Nigerian payout. Use Tink Demo Bank only.</p><h2>{esc(title)}</h2>{body}</main></body></html>""",
        headers={"Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
                 "Referrer-Policy":"no-referrer"})

def install_portal(app,store,provider,auth,env=os.environ):
    session_key=env["PORTAL_SESSION_SECRET"]
    if len(session_key)<32: raise ValueError("Portal session secret must have at least 32 characters")
    client_id=env["PORTAL_OIDC_CLIENT_ID"]
    client_secret=env["PORTAL_OIDC_CLIENT_SECRET"]
    callback=env["PORTAL_OIDC_REDIRECT_URI"]
    authorization_url=env["PORTAL_OIDC_AUTHORIZATION_URL"]
    token_url=env["PORTAL_OIDC_TOKEN_URL"]
    for url in (callback,authorization_url,token_url):
        if urlparse(url).scheme!="https" or not urlparse(url).hostname: raise ValueError("Portal URLs must use HTTPS")
    allowed=set(filter(None,env.get("PORTAL_ALLOWED_SUBJECTS","").split(",")))
    if not allowed: raise ValueError("Sandbox portal requires approved OIDC subject identifiers")
    app.add_middleware(SessionMiddleware,secret_key=session_key,https_only=True,same_site="lax",max_age=1800,session_cookie="apex_sandbox")
    def owner(req):
        sub=req.session.get("sub")
        if sub not in allowed: raise HTTPException(401,"Sign in to the sandbox")
        return sub
    def token(req):
        if not req.session.get("csrf"): req.session["csrf"]=secrets.token_urlsafe(32)
        return req.session["csrf"]
    def csrf(req): return f'<input type="hidden" name="csrf" value="{esc(token(req))}">'
    async def form(req):
        owner(req)
        if not req.headers.get("content-type","").startswith("application/x-www-form-urlencoded"):
            raise HTTPException(415,"Form required")
        data=await req.body()
        if len(data)>4096: raise HTTPException(413,"Form too large")
        fields={key:values[0] for key,values in parse_qs(data.decode("utf-8"),max_num_fields=12).items()}
        if not secrets.compare_digest(fields.get("csrf",""),token(req)): raise HTTPException(403,"Invalid form token")
        return fields
    billing_link = ""
    if env.get("STRIPE_SANDBOX_ENABLED") == "true":
        from .billing import install
        install(app, store, owner, csrf, form, page, env)
        billing_link = '<p><a href="/portal/billing">Stripe sandbox · Platform services</a></p>'

    @app.get("/portal",response_class=HTMLResponse)
    def home(req:Request):
        if req.session.get("sub") not in allowed:
            return page("Sandbox sign in",'<p>Access is restricted to approved testers.</p><a class="action" href="/portal/login">Sign in</a>')
        return page("Indicative remittance quote",f"""<form method="post" action="/portal/quote">{csrf(req)}
<label>Send amount in GBP pence (100 = £1.00)</label><input name="send_pence" type="number" min="100" max="100000" required>
<button>Get quote</button></form>{billing_link}<form method="post" action="/portal/logout">{csrf(req)}<button>Sign out</button></form>""")
    @app.get("/portal/login")
    def login(req:Request):
        req.session.clear()
        state=secrets.token_urlsafe(32); nonce=secrets.token_urlsafe(32); verifier=secrets.token_urlsafe(48)
        req.session.update({"state":state,"nonce":nonce,"verifier":verifier})
        challenge=base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
        return RedirectResponse(authorization_url+"?"+urlencode({"client_id":client_id,"redirect_uri":callback,
            "response_type":"code","scope":"openid","state":state,"nonce":nonce,
            "code_challenge":challenge,"code_challenge_method":"S256"}),status_code=303)
    @app.get("/portal/oidc-return")
    def login_return(req:Request,code:str="",state:str=""):
        expected=req.session.pop("state","")
        nonce=req.session.pop("nonce",""); verifier=req.session.pop("verifier","")
        if not expected or not state or not code or not nonce or not verifier or not secrets.compare_digest(expected,state):
            raise HTTPException(400,"Invalid sign-in state")
        try:
            r=httpx.post(token_url,data={"grant_type":"authorization_code","code":code,
                "redirect_uri":callback,"code_verifier":verifier,"client_id":client_id,
                "client_secret":client_secret},timeout=10,follow_redirects=False)
            r.raise_for_status()
            id_token=r.json()["id_token"]
            key=auth.keys.get_signing_key_from_jwt(id_token)
            claims=jwt.decode(id_token,key.key,algorithms=["RS256"],issuer=auth.issuer,
                audience=client_id,options={"require":["exp","iat","sub","iss","aud","nonce"]})
            if not secrets.compare_digest(claims["nonce"],nonce) or claims["sub"] not in allowed:
                raise ValueError("Not approved")
            if isinstance(claims["aud"],list) and len(claims["aud"])>1 and claims.get("azp")!=client_id:
                raise ValueError("Unexpected authorized party")
        except (httpx.HTTPError,jwt.PyJWTError,ValueError,KeyError,TypeError):
            req.session.clear()
            raise HTTPException(401,"Sandbox sign-in failed") from None
        req.session.clear(); req.session["sub"]=claims["sub"]; token(req)
        return RedirectResponse("/portal",status_code=303)
    @app.post("/portal/logout")
    async def logout(req:Request):
        await form(req); req.session.clear(); return RedirectResponse("/portal",status_code=303)
    @app.post("/portal/quote")
    async def new_quote(req:Request):
        data=await form(req)
        try: q=store.save_quote(owner(req),quote(int(data["send_pence"])))
        except (ValueError,KeyError): raise HTTPException(422,"Invalid sandbox amount") from None
        button="" if provider is None else f'<form method="post" action="/portal/payment">{csrf(req)}<input type="hidden" name="quote" value="{q["id"]}"><input type="hidden" name="key" value="{secrets.token_urlsafe(24)}"><button>Continue to Tink Demo Bank</button></form>'
        if provider is None: button="<p>Tink sandbox credentials not configured. Collection is unavailable.</p>"
        from decimal import Decimal
        return page("Sandbox quote",f'<p>Send £{Decimal(q["send_pence"])/100:.2f}; fee £{Decimal(q["fee_pence"])/100:.2f}; total £{Decimal(q["total_pence"])/100:.2f}.</p><p>Indicative recipient amount: NGN {Decimal(q["receive_kobo"])/100:,.2f}. This is not an executable FX quote.</p>{button}<p><a href="/portal">Back</a></p>')
    @app.post("/portal/payment")
    async def payment(req:Request):
        data=await form(req); sub=owner(req)
        if provider is None: raise HTTPException(503,"Tink sandbox disabled")
        try:
            key=data["key"]
            if not 16<=len(key)<=96: raise ValueError()
            p,new=store.reserve(sub,key,str(UUID(data["quote"])))
        except (ValueError,KeyError): raise HTTPException(400,"Invalid request") from None
        except Missing: raise HTTPException(404,"Quote not found") from None
        except Conflict as e: raise HTTPException(409,str(e)) from None
        if new:
            try:
                provider_id,url=provider.create(p["id"],p["total_pence"])
                p=store.constructed(sub,p["id"],provider_id,url)
            except ProviderError:
                p=store.transition(sub,p["id"],"CREATION_UNCERTAIN")
        return RedirectResponse("/portal/payment/"+p["id"],status_code=303)
    @app.get("/portal/payment/{id}")
    def payment_view(req:Request,id:UUID):
        try:p=store.get(owner(req),str(id))
        except Missing:raise HTTPException(404,"Payment not found") from None
        action=""
        if p["state"]=="AWAITING_CONSENT" and (p["consent_url"] or "").startswith("https://link.tink.com/"):
            action=f'<p><a class="action" rel="noreferrer" target="_blank" href="{esc(p["consent_url"])}">Open Tink Demo Bank</a></p>'
        return page("Sandbox collection",f'<p>Reference: {esc(p["id"])}</p><p>UK collection status: {esc(p["state"])}</p><p>Nigerian payout: not connected.</p>{action}<form method="post" action="/portal/payment/{esc(p["id"])}/refresh">{csrf(req)}<button>Refresh provider status</button></form><p><a href="/portal">New quote</a></p>')
    @app.post("/portal/payment/{id}/refresh")
    async def refresh(req:Request,id:UUID):
        await form(req); sub=owner(req)
        try:p=store.get(sub,str(id))
        except Missing:raise HTTPException(404,"Payment not found") from None
        if provider and p["provider_id"] and p["state"] not in {"REVIEW_REQUIRED","CREATION_UNCERTAIN"}:
            try:store.transition(sub,str(id),provider.status(p["provider_id"],p["total_pence"]))
            except ProviderError: raise HTTPException(502,"Provider status unavailable") from None
        return RedirectResponse("/portal/payment/"+p["id"],status_code=303)
