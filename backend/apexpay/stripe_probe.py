"""Explicit operator test. Never imported by the web service."""
import os
import re
import sqlite3
import sys
import time
from pathlib import Path

import stripe


def run(env, reference, timeout=60):
    if not re.fullmatch(r"[A-Za-z0-9_-]{16,64}", reference):
        raise ValueError("Supply a unique 16-64 character test reference")
    if env.get("APEX_MODE") != "sandbox" or env.get("STRIPE_SANDBOX_ENABLED") != "true":
        raise ValueError("Enable sandbox mode first")
    key = env["STRIPE_SECRET_KEY"]
    if not key.startswith(("sk_test_", "rk_test_")):
        raise ValueError("Only sandbox keys are accepted")
    api = stripe.StripeClient(key, max_network_retries=1).v1
    if api.accounts.retrieve_current().id != env["STRIPE_SANDBOX_ACCOUNT_ID"]:
        raise ValueError("Sandbox account mismatch")
    uri = Path(env["APEX_DB_PATH"]).resolve().as_uri() + "?mode=ro"
    with sqlite3.connect(uri, uri=True) as db:
        db.execute("SELECT id FROM stripe_events LIMIT 0")
        intent = api.payment_intents.create({
            "amount": 100, "currency": "gbp", "payment_method_types": ["card"],
            "payment_method": "pm_card_visa", "confirm": True,
            "description": "Apex-Pay sandbox transport test only",
            "metadata": {"apex_probe": reference},
        }, options={"idempotency_key": "apex-probe-" + reference})
        if (intent.livemode is not False or intent.status != "succeeded"
                or intent.amount_received != 100 or intent.currency != "gbp"):
            raise RuntimeError("Unexpected test result. Check the sandbox before retrying.")
        print("Verified simulated GBP 1 payment", intent.id, flush=True)
        end = time.monotonic() + timeout
        while True:
            row = db.execute("SELECT id FROM stripe_events WHERE kind=? AND resource=?",
                             ("payment_intent.succeeded", intent.id)).fetchone()
            if row:
                print("Verified signed event recorded by the running portal", row[0])
                return
            if time.monotonic() >= end:
                raise TimeoutError("Payment succeeded but webhook delivery remains unverified")
            time.sleep(2)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python -m apexpay.stripe_probe UNIQUE_TEST_REFERENCE")
    try:
        run(os.environ, sys.argv[1])
    except stripe.StripeError:
        sys.exit("Stripe request failed. Reconcile in the sandbox using the same reference.")
