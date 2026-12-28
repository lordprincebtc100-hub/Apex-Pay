import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from fastapi import Header, HTTPException
from fastapi.testclient import TestClient
import httpx
from apexpay.api import create_app,from_env
from apexpay.money import quote
from apexpay.store import Store
from apexpay.tink import TinkConfig,TinkSandbox,ProviderError

class MockTink:
    def __init__(self): self.calls=0; self.state="COLLECTION_OBSERVED"; self.fail=False
    def create(self,id,total):
        self.calls+=1
        if self.fail: raise ProviderError()
        return "test-"+id,"https://link.tink.com/test"
    def status(self,id,total): return self.state

def auth(x_test_user:str=Header(default="")):
    if not x_test_user: raise HTTPException(401)
    return x_test_user

class SandboxTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.store=Store(Path(self.temp.name)/"db.sqlite3")
        self.provider=MockTink()
        self.client=TestClient(create_app(self.store,self.provider,auth))
        self.h={"x-test-user":"alice","Idempotency-Key":"request_123456789"}
    def tearDown(self): self.client.close(); self.temp.cleanup()
    def new_quote(self):
        r=self.client.post("/v1/quotes",json={"send_pence":1200},headers=self.h)
        self.assertEqual(r.status_code,201)
        return r.json()["id"]
    def create(self,q=None):
        return self.client.post("/v1/payments",json={"quote_id":q or self.new_quote()},headers=self.h)
    def test_exact_money(self):
        self.assertEqual(quote(1234)["receive_kobo"],2221200)
        self.assertEqual(quote(1234)["total_pence"],1334)
        for value in [0,-1,True,1.5,100001]:
            with self.assertRaises(ValueError): quote(value)
    def test_idempotency_and_single_use(self):
        q=self.new_quote()
        first=self.create(q); second=self.create(q)
        self.assertEqual(first.status_code,201)
        self.assertEqual(first.json()["id"],second.json()["id"])
        self.assertEqual(self.provider.calls,1)
        self.assertEqual(self.create(self.new_quote()).status_code,409)
        other=dict(self.h,**{"Idempotency-Key":"another_123456789"})
        self.assertEqual(self.client.post("/v1/payments",json={"quote_id":q},headers=other).status_code,409)
    def test_owner_and_auth(self):
        p=self.create().json()
        self.assertEqual(self.client.get("/v1/payments/"+p["id"],headers={"x-test-user":"bob"}).status_code,404)
        self.assertEqual(self.client.get("/v1/payments/"+p["id"]).status_code,401)
    def test_quote_expiry(self):
        q=self.new_quote()
        with self.store.connect() as c: c.execute("UPDATE quotes SET expires_at=0 WHERE id=?",(q,))
        self.assertEqual(self.create(q).status_code,409)
        self.assertEqual(self.provider.calls,0)
    def test_collection_no_payout_and_callback_no_mutation(self):
        p=self.create().json()
        self.client.get("/tink/return?status=success")
        self.assertEqual(self.client.get("/v1/payments/"+p["id"],headers=self.h).json()["state"],"AWAITING_CONSENT")
        r=self.client.post("/v1/payments/"+p["id"]+"/refresh",headers=self.h).json()
        self.assertEqual(r["state"],"COLLECTION_OBSERVED")
        self.assertFalse(r["payout_enabled"])
        self.assertEqual(r["ngn_payout_status"],"NOT_CONNECTED")
    def test_ambiguous_create_not_retried(self):
        self.provider.fail=True
        q=self.new_quote()
        self.assertEqual(self.create(q).status_code,502)
        r=self.create(q)
        self.assertEqual(r.status_code,201)
        self.assertEqual(r.json()["state"],"CREATION_UNCERTAIN")
        self.assertEqual(self.provider.calls,1)
    def test_unconfigured_provider_and_live_lock(self):
        with TestClient(create_app(self.store,None,auth)) as c:
            r=c.post("/v1/payments",json={"quote_id":self.new_quote()},headers=self.h)
            self.assertEqual(r.status_code,503)
        with patch.dict(os.environ,{"APEX_MODE":"production"}):
            with self.assertRaises(RuntimeError): from_env()

class TinkContractTest(unittest.TestCase):
    def test_request_and_status(self):
        def handler(req):
            if req.url.path.endswith("/oauth/token"):
                self.assertIn(b"client_credentials",req.content)
                return httpx.Response(200,json={"access_token":"test"})
            if req.method=="POST":
                self.assertEqual(req.url.path,"/api/v1/payments/requests")
                body=json.loads(req.content); self.assertEqual(body["amount"],12.34)
                self.assertEqual(body["market"],"GB")
                self.assertEqual(body["paymentScheme"],"FASTER_PAYMENTS")
                return httpx.Response(200,json={"id":"sandbox-reference"})
            self.assertTrue(req.url.path.endswith("sandbox-reference/transfers"))
            return httpx.Response(200,json={"paymentRequestCreatedTransfers":[{"currency":"GBP","amount":12.34,"status":"SETTLED_PAYEE"}]})
        cfg=TinkConfig("test-id","test-secret","Synthetic payee","fixture","sort-code","demo-bank","https://sandbox.example.invalid/tink/return")
        client=TinkSandbox(cfg,httpx.MockTransport(handler))
        try:
            id,url=client.create("123456789",1234)
            self.assertIn("input_provider=demo-bank",url)
            self.assertEqual(client.status(id,1234),"COLLECTION_OBSERVED")
            self.assertEqual(client.status(id,999),"REVIEW_REQUIRED")
        finally: client.close()


class PortalTests(unittest.TestCase):
    def test_login_state_csrf_and_restricted_access(self):
        import re
        from urllib.parse import urlparse,parse_qs
        from types import SimpleNamespace
        from datetime import datetime, timedelta, timezone
        import jwt
        from cryptography.hazmat.primitives.asymmetric import rsa
        from apexpay.portal import install_portal
        from apexpay.api import OIDC
        key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
        oidc=OIDC("https://id.example.invalid","apex","https://id.example.invalid/jwks")
        oidc.keys=SimpleNamespace(get_signing_key_from_jwt=lambda _:SimpleNamespace(key=key.public_key()))
        with tempfile.TemporaryDirectory() as d:
            store=Store(Path(d)/"portal.sqlite3")
            provider=MockTink()
            app=create_app(store,provider,oidc)
            env={"PORTAL_SESSION_SECRET":"x"*48,"PORTAL_OIDC_CLIENT_ID":"portal",
                 "PORTAL_OIDC_CLIENT_SECRET":"fixture","PORTAL_OIDC_REDIRECT_URI":"https://sandbox.example.invalid/portal/oidc-return",
                 "PORTAL_OIDC_AUTHORIZATION_URL":"https://id.example.invalid/auth",
                 "PORTAL_OIDC_TOKEN_URL":"https://id.example.invalid/token","PORTAL_ALLOWED_SUBJECTS":"alice"}
            install_portal(app,store,provider,oidc,env)
            with TestClient(app,base_url="https://sandbox.example.invalid",follow_redirects=False) as c:
                self.assertEqual(c.post("/portal/quote",data={"send_pence":"100"}).status_code,401)
                self.assertIn("Sign in",c.get("/portal").text)
                start=c.get("/portal/login")
                self.assertEqual(start.status_code,303)
                q=parse_qs(urlparse(start.headers["location"]).query)
                self.assertEqual(q["code_challenge_method"],["S256"])
                now=datetime.now(timezone.utc)
                id_token=jwt.encode({"iss":oidc.issuer,"aud":"portal","sub":"alice","iat":now,
                    "exp":now+timedelta(minutes=5),"nonce":q["nonce"][0]},key,algorithm="RS256")
                with patch("apexpay.portal.httpx.post",return_value=httpx.Response(200,json={"id_token":id_token},request=httpx.Request("POST",env["PORTAL_OIDC_TOKEN_URL"]))) as exchange:
                    result=c.get("/portal/oidc-return",params={"code":"test-code","state":q["state"][0]})
                    self.assertEqual(result.status_code,303)
                    self.assertIn("code_verifier",exchange.call_args.kwargs["data"])
                home=c.get("/portal");self.assertIn("Indicative remittance quote",home.text)
                self.assertEqual(c.post("/portal/quote",data={"send_pence":"100","csrf":"wrong"}).status_code,403)
                csrf=re.search('name="csrf" value="([^"]+)"',home.text).group(1)
                r=c.post("/portal/quote",data={"send_pence":"1200","csrf":csrf})
                self.assertEqual(r.status_code,200);self.assertIn("NGN",r.text)
                self.assertEqual(c.get("/portal/oidc-return",params={"code":"replayed","state":q["state"][0]}).status_code,400)
    def test_api_oidc_signature_audience_and_scope(self):
        from types import SimpleNamespace
        from datetime import datetime,timedelta,timezone
        import jwt
        from cryptography.hazmat.primitives.asymmetric import rsa
        from apexpay.api import OIDC
        key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
        oidc=OIDC("https://id.example.invalid","apex","https://id.example.invalid/jwks")
        oidc.keys=SimpleNamespace(get_signing_key_from_jwt=lambda _:SimpleNamespace(key=key.public_key()))
        now=datetime.now(timezone.utc)
        def token(aud="apex",scope="apex:sandbox"):
            return jwt.encode({"iss":oidc.issuer,"aud":aud,"sub":"alice","iat":now,"exp":now+timedelta(minutes=5),"scope":scope},key,algorithm="RS256")
        with tempfile.TemporaryDirectory() as d:
            with TestClient(create_app(Store(Path(d)/"api.sqlite3"),MockTink(),oidc)) as c:
                for bad in (token("wrong"), token(scope=""), "invalid"):
                    self.assertEqual(c.post("/v1/quotes",json={"send_pence":100},headers={"Authorization":"Bearer "+bad}).status_code,401)
                self.assertEqual(c.post("/v1/quotes",json={"send_pence":100},headers={"Authorization":"Bearer "+token()}).status_code,201)

if __name__=="__main__": unittest.main()
