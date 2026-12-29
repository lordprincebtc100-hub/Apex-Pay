"""Optional local demo server with a short-lived public quote cache."""
import json
import math
from http.client import HTTPException
from email.utils import parsedate_to_datetime
import time
import threading
from pathlib import Path
from urllib.request import urlopen
from urllib.error import HTTPError
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = Path(__file__).parent
FILES = {'index.html':'text/html; charset=utf-8','app.js':'application/javascript','style.css':'text/css','manrope.woff2':'font/woff2'}
LOCK = threading.Lock()
cache = None
expires = 0

retry_at = 0
retry_status = 503
MIN_RETRY_SECONDS = 60
MAX_RETRY_SECONDS = 86400
MAX_BYTES = 250000


def fetch_rates():
    data = []
    for url in ('https://open.er-api.com/v6/latest/USD',
                'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,tether&vs_currencies=ngn'):
        with urlopen(url, timeout=5) as response:
            body = response.read(MAX_BYTES + 1)
            if len(body) > MAX_BYTES:
                raise ValueError("Oversized quote response")
            data.append(json.loads(body))
    fiat, crypto = data
    if fiat['base_code'] != 'USD':
        raise ValueError("Unexpected currency base")
    rates = fiat['rates']
    values = [rates[key] for key in ('GBP', 'EUR', 'NGN')]
    values.extend(crypto[key]['ngn'] for key in ('bitcoin', 'ethereum', 'tether'))
    if any(type(v) not in (int, float) or not math.isfinite(v) or v <= 0 for v in values):
        raise ValueError("Invalid quote")
    for rate in (values[2], values[2]/values[0], values[2]/values[1], *values[3:]):
        if not 0.5 <= rate * 1e6 <= 2**53 - 1:
            raise ValueError("Unrepresentable quote")
    return json.dumps(data, allow_nan=False).encode()


class QuoteUnavailable(OSError):
    def __init__(self, status, retry_after):
        super().__init__("Quote service cooling down")
        self.status = status
        self.retry_after = retry_after


def retry_delay(header):
    """Honor bounded upstream Retry-After seconds or an HTTP-date."""
    if not isinstance(header, str):
        return MIN_RETRY_SECONDS
    header = header.strip()
    try:
        if header.isascii() and header.isdecimal():
            # Avoid converting unusually large untrusted integers.
            seconds = MAX_RETRY_SECONDS if len(header) > 10 else int(header)
        else:
            moment = parsedate_to_datetime(header)
            if moment.tzinfo is None:
                return MIN_RETRY_SECONDS
            seconds = math.ceil(moment.timestamp() - time.time())
        return min(MAX_RETRY_SECONDS, max(MIN_RETRY_SECONDS, seconds))
    except (ValueError, TypeError, OverflowError, OSError):
        return MIN_RETRY_SECONDS


def quotes():
    global cache, expires, retry_at, retry_status
    with LOCK:
        now = time.monotonic()
        if cache is not None and now < expires:
            return cache
        if now < retry_at:
            raise QuoteUnavailable(retry_status, max(1, math.ceil(retry_at - now)))
        try:
            cache = fetch_rates()
        except HTTPError as exc:
            retry_status = 429 if exc.code == 429 else 503
            delay = retry_delay(exc.headers.get("Retry-After") if exc.headers else None) if exc.code in (429, 503) else MIN_RETRY_SECONDS
            retry_at = time.monotonic() + delay
            raise QuoteUnavailable(retry_status, delay) from exc
        except (HTTPException, OSError, ValueError, KeyError, TypeError, OverflowError, RecursionError) as exc:
            retry_status = 503
            retry_at = time.monotonic() + MIN_RETRY_SECONDS
            raise QuoteUnavailable(retry_status, MIN_RETRY_SECONDS) from exc
        expires = time.monotonic() + 300
        return cache


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        name = self.path.split('?',1)[0][1:] or 'index.html'
        if name == 'quotes':
            try:
                body, mime = quotes(), 'application/json'
            except QuoteUnavailable as exc:
                self.send_response(exc.status)
                self.send_header("Retry-After", str(exc.retry_after))
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            except (ValueError, OSError):
                self.send_error(503)
                return
        elif name in FILES:
            body, mime = (ROOT/name).read_bytes(), FILES[name]
            if name == 'index.html':
                body = body.replace(b'<body>',b'<body data-quotes="local">')
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.end_headers()
        self.wfile.write(body)

if __name__ == '__main__':
    print('Apex Pay at http://127.0.0.1:8788',flush=True)
    ThreadingHTTPServer(('127.0.0.1',8788),Handler).serve_forever()
