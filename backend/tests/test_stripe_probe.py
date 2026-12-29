import sqlite3
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from apexpay.stripe_probe import run


class ProbeTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.env = dict(APEX_MODE="sandbox", STRIPE_SANDBOX_ENABLED="true",
                        STRIPE_SECRET_KEY="sk_test_dummy", STRIPE_SANDBOX_ACCOUNT_ID="acct_fake",
                        APEX_DB_PATH=temp.name + "/test.sqlite")
        with sqlite3.connect(self.env["APEX_DB_PATH"]) as db:
            db.execute("CREATE TABLE stripe_events(id TEXT,kind TEXT,resource TEXT)")
        mock = patch("apexpay.stripe_probe.stripe.StripeClient")
        self.addCleanup(mock.stop)
        self.api = mock.start().return_value.v1
        self.api.accounts.retrieve_current.return_value.id = "acct_fake"
        self.create = self.api.payment_intents.create
        self.create.return_value = SimpleNamespace(id="pi_test", status="succeeded",
                                                   amount_received=100, currency="gbp", livemode=False)
        self.ref = "sandbox-probe-001"

    def test_guards(self):
        for override in [{"APEX_MODE":"live"}, {"STRIPE_SECRET_KEY":"sk_live_dummy"},
                         {"STRIPE_SANDBOX_ACCOUNT_ID":"acct_wrong"}]:
            with self.assertRaises(ValueError):
                run(self.env | override, self.ref, 0)
        self.create.assert_not_called()

    def test_event_correlation(self):
        with sqlite3.connect(self.env["APEX_DB_PATH"]) as db:
            db.execute("INSERT INTO stripe_events VALUES('evt_other','payment_intent.succeeded','pi_other')")
        with self.assertRaises(TimeoutError):
            run(self.env, self.ref, 0)
        with sqlite3.connect(self.env["APEX_DB_PATH"]) as db:
            db.execute("INSERT INTO stripe_events VALUES('evt_test','payment_intent.succeeded','pi_test')")
        run(self.env, self.ref, 0)
        self.assertEqual(self.create.call_args_list[0], self.create.call_args_list[1])
        self.assertEqual(self.create.call_args.args[0]["payment_method"], "pm_card_visa")

    def test_unexpected_result(self):
        self.create.return_value.livemode = True
        with self.assertRaises(RuntimeError):
            run(self.env, self.ref, 0)
