"""Optional local demo server with a short-lived public quote cache."""
import json
import math
from http.client import HTTPException
import time
import threading
from pathlib import Path
from urllib.request import urlopen
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = Path(__file__).parent
FILES = {'index.html':'text/html; charset=utf-8','app.js':'application/javascript','style.css':'text/css','manrope.woff2':'font/woff2'}
LOCK = threading.Lock()
cache = None
expires = 0

retry_at = 0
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


def quotes():
    global cache, expires, retry_at
    with LOCK:
        now = time.monotonic()
        if cache is not None and now < expires:
            return cache
        if now < retry_at:
            raise OSError("Quote service cooling down")
        try:
            cache = fetch_rates()
        except (HTTPException, OSError, ValueError, KeyError, TypeError, OverflowError, RecursionError) as exc:
            retry_at = time.monotonic() + 60
            raise OSError("Quotes unavailable") from exc
        expires = time.monotonic() + 300
        return cache


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        name = self.path.split('?',1)[0][1:] or 'index.html'
        if name == 'quotes':
            try:
                body, mime = quotes(), 'application/json'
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
