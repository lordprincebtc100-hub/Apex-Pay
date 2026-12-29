"""Optional Stripe sandbox for standalone services. Never touches remittance records."""
import hashlib
import re
import secrets
import time
from html import escape
from urllib.parse import urlsplit

import stripe
from fastapi import HTTPException, Request
from starlette.concurrency import run_in_threadpool

PATH = "/portal/billing"
HOSTS = {"checkout.stripe.com", "invoice.stripe.com", "connect.stripe.com", "billing.stripe.com"}
LABELS = {"once": "One-off service", "monthly": "Monthly subscription",
          "invoice": "Service invoice", "manage": "Manage billing", "connect": "Onboard UK business"}


def install(app, store, owner, csrf, form, page, env):
    key = env["STRIPE_SECRET_KEY"]
    secret = env["STRIPE_WEBHOOK_SECRET"]
    if env.get("APEX_MODE", "sandbox") != "sandbox":
        raise RuntimeError("Sandbox mode required")
    if not key.startswith(("sk_test_", "rk_test_")) or not secret.startswith("whsec_"):
        raise RuntimeError("Stripe sandbox credentials required")
    callback = urlsplit(env["PORTAL_OIDC_REDIRECT_URI"])
    back = "https://" + callback.netloc + PATH
    client = stripe.StripeClient(key, max_network_retries=1)
    api = client.v1
    if api.accounts.retrieve_current().id != env["STRIPE_SANDBOX_ACCOUNT_ID"]:
        raise RuntimeError("Wrong Stripe sandbox")
    tax = env.get("STRIPE_AUTOMATIC_TAX") == "true"
    if tax and api.tax.settings.retrieve().status != "active":
        raise RuntimeError("Stripe Tax settings incomplete")
    prices = {}
    for kind in ("once", "monthly"):
        pid = env.get("STRIPE_PRICE_" + kind.upper())
        if pid:
            price = api.prices.retrieve(pid)
            if (price.livemode or not price.active or price.currency != "gbp"
                    or not price.unit_amount or getattr(price, "custom_unit_amount", None)
                    or (kind == "once") != (price.recurring is None)
                    or (price.recurring and (price.recurring.interval != "month"
                        or price.recurring.interval_count != 1 or price.recurring.usage_type != "licensed"))):
                raise RuntimeError("Expected a fixed GBP sandbox price for " + kind)
            prices[kind] = price
    if "once" in prices:
        prices["invoice"] = prices["once"]

    with store.connect() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS stripe_ops(
            subject TEXT, token TEXT, stage TEXT, created INTEGER, resource TEXT,
            PRIMARY KEY(subject,token,stage));
        CREATE TABLE IF NOT EXISTS stripe_events(
            id TEXT PRIMARY KEY, kind TEXT, resource TEXT, created INTEGER);
        """)

    def lookup(sub, token, stage):
        with store.connect() as db:
            row = db.execute("SELECT resource FROM stripe_ops WHERE subject=? AND token=? AND stage=?",
                             (sub, token, stage)).fetchone()
            return row[0] if row else None

    def create(sub, token, stage, fn, params):
        # Persist an opaque operation key before calling Stripe. Never store bearer URLs.
        with store.connect() as db:
            db.execute("INSERT OR IGNORE INTO stripe_ops VALUES(?,?,?, ?,NULL)",
                       (sub, token, stage, int(time.time())))
            row = db.execute("SELECT rowid,* FROM stripe_ops WHERE subject=? AND token=? AND stage=?",
                             (sub, token, stage)).fetchone()
        if row["resource"]:
            return row["resource"]
        if time.time() - row["created"] > 23 * 3600:
            raise HTTPException(409, "Uncertain operation. Reconcile in the sandbox before retrying.")
        identity = hashlib.sha256(repr((sub, token, stage)).encode()).hexdigest()
        result = fn(params=params, options={"idempotency_key": "apex-" + identity})
        if getattr(result, "livemode", False):
            raise HTTPException(502, "Unexpected live resource")
        with store.connect() as db:
            db.execute("UPDATE stripe_ops SET resource=? WHERE rowid=?", (result.id, row["rowid"]))
        return result.id

    def perform(sub, kind, nonce):
        if kind == "connect":
            core = client.v2.core
            account = create(sub, "identity", "merchant", core.accounts.create, {
                "dashboard": "full", "identity": {"country": "gb"},
                "defaults": {"responsibilities": {"fees_collector": "stripe", "losses_collector": "stripe"}},
                "configuration": {"merchant": {"capabilities": {"card_payments": {"requested": True}}}}})
            return core.account_links.create({"account": account, "use_case": {
                "type": "account_onboarding", "account_onboarding": {
                    "return_url": back, "refresh_url": back}}}).url
        if kind == "monthly":
            # One subscription checkout per tester in this pilot, including concurrent starts.
            nonce = "monthly-v1"
        customer = create(sub, "identity", "customer", api.customers.create,
                          {"metadata": {"project": "apex_pay_sandbox"},
                           "email": "tester-" + hashlib.sha256(sub.encode()).hexdigest()[:16] + "@example.invalid"})
        if kind == "manage":
            return api.billing_portal.sessions.create({"customer": customer, "return_url": back}).url
        pid = prices[kind].id
        common = {"customer": customer, "automatic_tax": {"enabled": tax},
                  "metadata": {"apex_ref": nonce, "service": kind}}
        if kind == "invoice":
            inv = create(sub, nonce, "invoice", api.invoices.create, {
                **common, "collection_method": "send_invoice", "days_until_due": 14,
                "pending_invoice_items_behavior": "exclude", "auto_advance": False})
            create(sub, nonce, "item", api.invoice_items.create, {
                "customer": customer, "invoice": inv, "pricing": {"price": pid}, "quantity": 1})
            invoice = api.invoices.retrieve(inv)
            if invoice.status == "draft":
                invoice = api.invoices.finalize_invoice(inv, {"auto_advance": False},
                                                       options={"idempotency_key": "final-" + inv})
            return invoice.hosted_invoice_url
        data = {**common, "ui_mode": "hosted", "origin_context": "web",
                "integration_identifier": "hosted_web_0001",
                "mode": "subscription" if kind == "monthly" else "payment",
                "line_items": [{"price": pid, "quantity": 1}],
                "success_url": back, "cancel_url": back, "customer_update": {"address": "auto"}}
        if kind == "monthly":
            data["subscription_data"] = {"metadata": common["metadata"]}
        sid = create(sub, nonce, kind, api.checkout.sessions.create, data)
        return api.checkout.sessions.retrieve(sid).url

    @app.get(PATH)
    def index(req: Request):
        sub = owner(req)
        body = "<p>Test only · Platform services. No transfer funding or payouts.</p>"
        body += "<p>Automatic tax " + ("on" if tax else "off") + "</p>"
        for kind, label in LABELS.items():
            price = prices.get(kind)
            if price:
                label += f" · £{price.unit_amount / 100:.2f}"
            elif kind not in ("manage", "connect"):
                body += f"<p>{label} · Price not configured</p>"
                continue
            elif kind == "manage" and not lookup(sub, "identity", "customer"):
                continue
            body += (f'<form method="post" action="{PATH}/{kind}">{csrf(req)}'
                     f'<input type="hidden" name="nonce" value="{secrets.token_hex(16)}">'
                     f'<p><button>{label}</button></p></form>')
        body += "<h3>Recent requests</h3><p>Returning from Stripe does not confirm payment.</p>"
        with store.connect() as db:
            rows = db.execute("""SELECT stage, resource FROM stripe_ops WHERE subject=?
                AND stage IN ('once','monthly','invoice','merchant')
                ORDER BY rowid DESC LIMIT 10""", (sub,)).fetchall()
        for stage, rid in rows:
            status = "Pending reconciliation"
            if rid:
                try:
                    if stage == "merchant":
                        acct = client.v2.core.accounts.retrieve(rid, {"include": ["configuration.merchant"]})
                        status = acct.configuration.merchant.capabilities.card_payments.status
                    elif stage == "invoice":
                        status = api.invoices.retrieve(rid).status
                    else:
                        session = api.checkout.sessions.retrieve(rid)
                        status = session.status + " / " + session.payment_status
                        if stage == "monthly" and session.subscription:
                            status += " / " + api.subscriptions.retrieve(session.subscription).status
                except stripe.StripeError:
                    status = "Status unavailable"
            body += f"<p>{escape(stage)} · {escape(status)}</p>"
        return page("Stripe sandbox", body + '<a href="/portal">Back to Apex-Pay</a>')

    @app.post(PATH + "/{kind}")
    async def begin(req: Request, kind: str):
        fields = await form(req)
        nonce = fields.get("nonce", "")
        if not re.fullmatch("[a-f0-9]{32}", nonce) or kind not in LABELS:
            raise HTTPException(400, "Invalid sandbox request")
        if kind not in prices and kind not in ("manage", "connect"):
            raise HTTPException(409, "Test price not configured")
        try:
            url = await run_in_threadpool(perform, owner(req), kind, nonce)
        except stripe.StripeError:
            raise HTTPException(502, "Check Stripe sandbox configuration and reconcile before retrying") from None
        parsed = urlsplit(url or "")
        if parsed.scheme != "https" or parsed.netloc not in HOSTS:
            raise HTTPException(409, "Hosted link unavailable. Check the request status.")
        return page("Continue to Stripe", f'<a class="action" href="{escape(url)}">Open Stripe sandbox</a>')

    @app.post("/stripe/webhook")
    async def webhook(req: Request):
        raw = await req.body()
        if len(raw) > 512000:
            raise HTTPException(413, "Payload too large")
        try:
            event = stripe.Webhook.construct_event(raw, req.headers.get("stripe-signature", ""), secret)
        except (ValueError, stripe.SignatureVerificationError):
            raise HTTPException(400, "Invalid Stripe event") from None
        if event.livemode is not False or getattr(event, "account", None):
            raise HTTPException(400, "Expected a platform sandbox event")
        # Audit only. Current Stripe objects determine status, never delivery order.
        with store.connect() as db:
            db.execute("INSERT OR IGNORE INTO stripe_events VALUES(?,?,?,?)",
                       (event.id, event.type, event.data.object.id, event.created))
        return {"received": True}
