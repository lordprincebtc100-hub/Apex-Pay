"""Optional local demo server with a short-lived public quote cache."""
import json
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

def quotes():
    global cache, expires
    with LOCK:
        if time.monotonic() >= expires:
            data = []
            for url in ('https://open.er-api.com/v6/latest/USD',
                        'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,tether&vs_currencies=ngn'):
                with urlopen(url, timeout=5) as response:
                    data.append(json.loads(response.read(250000)))
            cache = json.dumps(data,allow_nan=False).encode()
            expires = time.monotonic()+300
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
