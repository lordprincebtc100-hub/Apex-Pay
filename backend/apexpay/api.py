"""Authenticated sandbox API. No real payment mode or Nigerian payout is enabled."""
import os
import re
from pathlib import Path
from uuid import UUID
from typing import Annotated
import jwt
from fastapi import FastAPI, Depends, Header, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, StrictInt, ConfigDict
from .money import quote
from .store import Store, Conflict, Missing
from .tink import TinkConfig, TinkSandbox, ProviderError

class QuoteInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    send_pence: StrictInt

class PaymentInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    quote_id: UUID

class OIDC:
    def __init__(self, issuer, audience, jwks):
        if not issuer.startswith("https://") or not jwks.startswith("https://") or not audience:
            raise ValueError("HTTPS OIDC issuer/JWKS and audience required")
        self.issuer, self.audience = issuer, audience
        self.keys = jwt.PyJWKClient(jwks, timeout=5)
    def __call__(self, cred: Annotated[HTTPAuthorizationCredentials, Depends(HTTPBearer())]):
        try:
            key = self.keys.get_signing_key_from_jwt(cred.credentials)
            p = jwt.decode(cred.credentials, key.key, algorithms=["RS256"],
                issuer=self.issuer, audience=self.audience,
                options={"require":["exp","iat","sub","iss","aud"]})
            if not isinstance(p["sub"],str) or not p["sub"] or len(p["sub"])>255:
                raise ValueError("Invalid subject")
            if "apex:sandbox" not in p.get("scope","").split():
                raise ValueError("Missing scope")
            return p["sub"]
        except (jwt.PyJWTError, ValueError, TypeError):
            raise HTTPException(401,"Invalid or expired sandbox access token") from None

def public(p):
    return {k:p[k] for k in ("id","quote_id","total_pence","state","consent_url","updated_at")} | {
        "mode":"sandbox","payout_enabled":False,"ngn_payout_status":"NOT_CONNECTED"}

def create_app(store, provider, auth):
    app = FastAPI(title="Apex-Pay UK–Nigeria sandbox", version="0.2.0",
                  docs_url="/docs", redoc_url=None)
    @app.middleware("http")
    async def headers(req, call_next):
        response = await call_next(req)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response
    @app.get("/healthz")
    def health():
        return {"status":"ok","mode":"sandbox","tink_configured":provider is not None,
                "payout_enabled":False}
    @app.post("/v1/quotes",status_code=201)
    def get_quote(body:QuoteInput, owner:str=Depends(auth)):
        try: return store.save_quote(owner,quote(body.send_pence))
        except ValueError as e: raise HTTPException(422,str(e)) from None
    @app.post("/v1/payments",status_code=201)
    def create(body:PaymentInput, idempotency_key:Annotated[str,Header(alias="Idempotency-Key")],
               owner:str=Depends(auth)):
        if provider is None: raise HTTPException(503,"Tink sandbox not configured")
        if not re.fullmatch(r"[A-Za-z0-9_-]{16,96}",idempotency_key):
            raise HTTPException(400,"Invalid idempotency key")
        try: p,new = store.reserve(owner,idempotency_key,str(body.quote_id))
        except Missing: raise HTTPException(404,"Quote not found") from None
        except Conflict as e: raise HTTPException(409,str(e)) from None
        if not new: return public(p)
        try:
            provider_id,url = provider.create(p["id"],p["total_pence"])
            return public(store.constructed(owner,p["id"],provider_id,url))
        except ProviderError:
            # Never retry an ambiguous external create; reconciliation required.
            store.transition(owner,p["id"],"CREATION_UNCERTAIN")
            raise HTTPException(502,"Provider create outcome uncertain; do not submit a new quote") from None
    @app.get("/v1/payments/{id}")
    def status(id:UUID,owner:str=Depends(auth)):
        try: p=store.get(owner,str(id))
        except Missing: raise HTTPException(404,"Payment not found") from None
        return public(p)
    @app.post("/v1/payments/{id}/refresh")
    def refresh(id:UUID,owner:str=Depends(auth)):
        try: p=store.get(owner,str(id))
        except Missing: raise HTTPException(404,"Payment not found") from None
        if not p["provider_id"] or provider is None: return public(p)
        if p["state"] in {"REVIEW_REQUIRED","CREATION_UNCERTAIN"}: return public(p)
        try:
            result=provider.status(p["provider_id"],p["total_pence"])
            return public(store.transition(owner,str(id),result))
        except ProviderError: raise HTTPException(502,"Provider status currently unavailable") from None
    @app.get("/tink/return")
    def callback():
        # A callback is never payment evidence. No state changes or redirect from user input.
        return {"message":"Return to Apex-Pay and refresh your payment status. Nigerian payout is not connected."}
    return app

def from_env():
    if os.getenv("APEX_MODE","sandbox")!="sandbox":
        raise RuntimeError("Live mode is locked until regulated payout, reconciliation and security approval")
    auth=OIDC(os.environ["OIDC_ISSUER"],os.environ["OIDC_AUDIENCE"],os.environ["OIDC_JWKS_URL"])
    provider=None
    if os.getenv("TINK_SANDBOX_ENABLED")=="true":
        if os.getenv("TINK_CREDENTIALS_ARE_SANDBOX")!="true":
            raise RuntimeError("Confirm sandbox credentials only")
        provider=TinkSandbox(TinkConfig(
            os.environ["TINK_CLIENT_ID"],os.environ["TINK_CLIENT_SECRET"],
            os.environ["TINK_RECIPIENT_NAME"],os.environ["TINK_RECIPIENT_ACCOUNT"],
            os.environ["TINK_RECIPIENT_ACCOUNT_TYPE"],os.environ["TINK_DEMO_PROVIDER"],
            os.environ["TINK_REDIRECT_URI"],os.getenv("TINK_MERCHANT_ID","")))
    path=Path(os.getenv("APEX_DB_PATH","data/apex.sqlite3"))
    path.parent.mkdir(parents=True,exist_ok=True)
    store=Store(path)
    app=create_app(store,provider,auth)
    if os.getenv("PORTAL_ENABLED")=="true":
        from .portal import install_portal
        install_portal(app,store,provider,auth)
    return app
