import base64
import hashlib
import hmac
import json
import tempfile
import time
import unittest
from types import SimpleNamespace as Obj
from unittest.mock import patch

from fastapi.testclient import TestClient
from itsdangerous import TimestampSigner

from apexpay.api import create_app
from apexpay.portal import install_portal
from apexpay.store import Store

ENV = dict(PORTAL_SESSION_SECRET="s"*40, PORTAL_ALLOWED_SUBJECTS="tester,other",
           PORTAL_OIDC_CLIENT_ID="test", PORTAL_OIDC_CLIENT_SECRET="fake",
           PORTAL_OIDC_REDIRECT_URI="https://local.test/portal/oidc-return",
           PORTAL_OIDC_AUTHORIZATION_URL="https://local.test/auth",
           PORTAL_OIDC_TOKEN_URL="https://local.test/token",
           STRIPE_SANDBOX_ENABLED="true", STRIPE_SANDBOX_ACCOUNT_ID="acct_test",
           STRIPE_SECRET_KEY="sk_test_fake", STRIPE_WEBHOOK_SECRET="whsec_fake")
PATH = "/portal/billing"


class Billing(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.store = Store(tmp.name + "/state.db")
        mock = patch("stripe.StripeClient")
        self.addCleanup(mock.stop)
        self.sdk = mock.start().return_value
        self.api = self.sdk.v1
        self.api.accounts.retrieve_current.return_value.id = "acct_test"
        self.api.customers.create.return_value.id = "cus_test"
        self.api.customers.create.return_value.livemode = False
        self.api.prices.retrieve.side_effect = lambda pid: Obj(
            id=pid, currency="gbp", active=True, livemode=False, unit_amount=100,
            recurring=None if pid == "price_a" else Obj(interval="month", interval_count=1,
                                                       usage_type="licensed"))
        sessions = self.api.checkout.sessions
        sessions.create.return_value = Obj(id="cs_test")
        sessions.retrieve.return_value = Obj(url="https://checkout.stripe.com/test",
                                             payment_status="unpaid", status="open", subscription=None)

    def app(self, **overrides):
        app = create_app(self.store, None, lambda: "tester")
        install_portal(app, self.store, None, None, ENV | overrides)
        self.web = TestClient(app, base_url="https://local.test")

    def login(self, sub="tester"):
        payload = base64.b64encode(json.dumps({"sub": sub, "csrf": "token"}).encode())
        cookie = TimestampSigner(ENV["PORTAL_SESSION_SECRET"]).sign(payload).decode()
        self.web.cookies.clear()
        self.web.cookies.set("apex_sandbox", cookie)

    def post(self, kind, nonce="a"*32, csrf="token"):
        return self.web.post(PATH+"/"+kind, data=dict(csrf=csrf, nonce=nonce))

    def test_guard(self):
        for settings in [dict(STRIPE_SECRET_KEY="sk_live_example"),
                         dict(STRIPE_SANDBOX_ACCOUNT_ID="acct_other"),
                         dict(STRIPE_AUTOMATIC_TAX="true"), dict(APEX_MODE="live")]:
            with self.assertRaises(RuntimeError):
                self.app(**settings)

    def test_access(self):
        self.app()
        self.assertEqual(self.web.get(PATH).status_code, 401)
        self.login()
        self.assertIn("Price not configured", self.web.get(PATH).text)
        self.assertEqual(self.post("once", csrf="wrong").status_code, 403)
        self.assertEqual(self.post("once").status_code, 409)
        self.assertEqual(self.post("transfer").status_code, 400)
        self.api.customers.create.assert_not_called()
        self.assertFalse(self.web.get("/healthz").json()["payout_enabled"])

    def test_checkout(self):
        self.app(STRIPE_PRICE_ONCE="price_a", STRIPE_PRICE_MONTHLY="price_b")
        self.login()
        for kind, nonce in [("once","a"),("once","a"),("monthly","b"),("monthly","c")]:
            self.assertIn("https://checkout.stripe.com", self.post(kind, nonce*32).text)
        calls = self.api.checkout.sessions.create.call_args_list
        self.assertEqual([c.kwargs["params"]["mode"] for c in calls], ["payment","subscription"])
        self.assertFalse(calls[0].kwargs["params"]["automatic_tax"]["enabled"])
        self.assertIn("unpaid", self.web.get(PATH).text)
        self.login("other")
        self.assertNotIn("unpaid", self.web.get(PATH).text)

    def test_invoice(self):
        self.app(STRIPE_PRICE_ONCE="price_a")
        self.login()
        api = self.api
        api.invoices.create.return_value = Obj(id="in_1")
        api.invoice_items.create.return_value = Obj(id="ii_1")
        api.invoices.retrieve.return_value.status = "draft"
        api.invoices.finalize_invoice.return_value.hosted_invoice_url = "https://invoice.stripe.com/test"
        self.assertIn("https://invoice.stripe.com", self.post("invoice").text)
        self.assertEqual(api.invoice_items.create.call_args.kwargs["params"]["invoice"], "in_1")
        api.invoices.send_invoice.assert_not_called()

    def test_connect(self):
        self.app()
        self.login()
        core = self.sdk.v2.core
        core.accounts.create.return_value = Obj(id="acct_business")
        core.account_links.create.return_value.url = "https://connect.stripe.com/test"
        self.assertIn("https://connect.stripe.com", self.post("connect").text)
        core.account_links.create.return_value.url = "https://example.com/spoof"
        self.assertEqual(self.post("connect").status_code, 409)
        core.accounts.create.assert_called_once()
        self.api.customers.create.assert_not_called()

    def test_signatures(self):
        self.app()
        def send(live=False, key=b"whsec_fake"):
            now = int(time.time())
            raw = json.dumps(dict(object="event", id="evt_test", livemode=live, created=now,
                                  type="invoice.paid", data={"object":{"object":"invoice","id":"in_1"}}))
            sig = hmac.new(key, f"{now}.{raw}".encode(), hashlib.sha256).hexdigest()
            return self.web.post("/stripe/webhook", content=raw,
                                 headers={"stripe-signature":f"t={now},v1={sig}"}).status_code
        self.assertEqual([send(key=b"wrong"), send(True), send(), send()], [400,400,200,200])
        with self.store.connect() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM stripe_events").fetchone()[0], 1)
            self.assertEqual(db.execute("SELECT COUNT(*) FROM payments").fetchone()[0], 0)

    def test_disabled(self):
        self.app(STRIPE_SANDBOX_ENABLED="false")
        self.login()
        self.assertEqual(self.web.get(PATH).status_code, 404)
        self.assertNotIn(PATH, self.web.get("/portal").text)

    def test_manage(self):
        self.app(STRIPE_PRICE_ONCE="price_a")
        self.login()
        self.post("once")
        sessions = self.api.billing_portal.sessions
        sessions.create.return_value.url = "https://billing.stripe.com/test"
        self.assertIn("https://billing.stripe.com", self.post("manage").text)
        self.assertEqual(sessions.create.call_args.args[0]["customer"], "cus_test")

    def test_bad_price(self):
        self.api.prices.retrieve.side_effect = None
        self.api.prices.retrieve.return_value = Obj(livemode=True)
        with self.assertRaises(RuntimeError):
            self.app(STRIPE_PRICE_ONCE="price_a")
