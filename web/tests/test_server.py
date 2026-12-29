import io
import json
import unittest
from unittest.mock import patch

import server


def payload(data):
    return io.BytesIO(json.dumps(data).encode())


class Quotes(unittest.TestCase):
    def setUp(self):
        server.cache = None
        server.expires = server.retry_at = 0
        self.fiat = dict(base_code="USD", rates=dict(GBP=.8, EUR=.9, NGN=1400))
        self.crypto = {key: dict(ngn=100) for key in ("bitcoin", "tether", "ethereum")}

    @patch("server.urlopen")
    def test_cached_pair(self, request):
        request.side_effect = [payload(self.fiat), payload(self.crypto)]
        self.assertEqual(json.loads(server.quotes()), [self.fiat, self.crypto])
        self.assertEqual(json.loads(server.quotes())[0], self.fiat)
        self.assertEqual(request.call_count, 2)

    @patch("server.time.monotonic")
    @patch("server.urlopen")
    def test_backoff_and_recovery(self, request, clock):
        clock.return_value = 100
        request.side_effect = [payload(self.fiat), payload({}), payload(self.fiat), payload(self.crypto)]
        for _ in range(2):
            with self.assertRaises(OSError):
                server.quotes()
        self.assertIsNone(server.cache)
        self.assertEqual(request.call_count, 2)
        clock.return_value = 160
        self.assertTrue(server.quotes())

    @patch("server.urlopen")
    def test_invalid_rates(self, request):
        for bad in (True, 0, -1, "100", None, 1e30):
            self.fiat["rates"]["NGN"] = bad
            request.side_effect = [payload(self.fiat), payload(self.crypto)]
            with self.assertRaises(ValueError):
                server.fetch_rates()
