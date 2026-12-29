import io
import json
import unittest
from unittest.mock import Mock, patch
from urllib.error import HTTPError
from email.message import Message
from email.utils import formatdate

import server


def payload(data):
    return io.BytesIO(json.dumps(data).encode())


class Quotes(unittest.TestCase):
    def setUp(self):
        server.cache = None
        server.expires = server.retry_at = 0
        server.retry_status = 503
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

    def rate_limit(self, status, header):
        headers = Message()
        headers["Retry-After"] = header
        return HTTPError("https://provider.example/quotes", status, "limited", headers, None)

    @patch("server.time.monotonic")
    @patch("server.urlopen")
    def test_expired_pair_does_not_return_stale_or_partial_data_during_provider_backoff(self, request, clock):
        clock.return_value = 100
        new_fiat = dict(base_code="USD", rates=dict(GBP=.8, EUR=.9, NGN=1500))
        request.side_effect = [
            payload(self.fiat), payload(self.crypto),
            payload(new_fiat), self.rate_limit(429, "120"),
            payload(new_fiat), payload(self.crypto),
        ]
        self.assertEqual(json.loads(server.quotes()), [self.fiat, self.crypto])
        clock.return_value = 401
        with self.assertRaises(server.QuoteUnavailable) as failure:
            server.quotes()
        self.assertEqual((failure.exception.status, failure.exception.retry_after), (429, 120))
        clock.return_value = 520
        with self.assertRaises(server.QuoteUnavailable) as cooling:
            server.quotes()
        self.assertEqual((cooling.exception.status, cooling.exception.retry_after), (429, 1))
        self.assertEqual(request.call_count, 4)
        clock.return_value = 521
        self.assertEqual(json.loads(server.quotes()), [new_fiat, self.crypto])
        self.assertEqual(request.call_count, 6)

    @patch("server.time.time", return_value=1_800_000_000)
    def test_retry_header_bounds_and_http_date(self, clock):
        self.assertEqual(server.retry_delay(None), 60)
        self.assertEqual(server.retry_delay("nonsense"), 60)
        self.assertEqual(server.retry_delay("0"), 60)
        self.assertEqual(server.retry_delay("180"), 180)
        self.assertEqual(server.retry_delay("999999999999999999999"), 86400)
        self.assertEqual(server.retry_delay(formatdate(clock.return_value + 180, usegmt=True)), 180)
        self.assertEqual(server.retry_delay(formatdate(clock.return_value - 10, usegmt=True)), 60)

    @patch("server.time.monotonic", return_value=100)
    @patch("server.urlopen")
    def test_provider_503_honors_retry_header(self, request, clock):
        request.side_effect = self.rate_limit(503, "150")
        with self.assertRaises(server.QuoteUnavailable) as failure:
            server.quotes()
        self.assertEqual((failure.exception.status, failure.exception.retry_after), (503, 150))
        self.assertEqual(server.retry_at, 250)
        self.assertEqual(request.call_count, 1)

    def test_route_returns_retry_metadata_without_exposing_provider_content(self):
        handler = object.__new__(server.Handler)
        handler.path = "/quotes"
        handler.send_response = Mock()
        handler.send_header = Mock()
        handler.end_headers = Mock()
        with patch("server.quotes", side_effect=server.QuoteUnavailable(429, 90)):
            handler.do_GET()
        handler.send_response.assert_called_once_with(429)
        handler.send_header.assert_any_call("Retry-After", "90")
        handler.send_header.assert_any_call("Content-Length", "0")
        handler.send_header.assert_any_call("Cache-Control", "no-store")
        handler.end_headers.assert_called_once()
