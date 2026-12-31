# Apex Pay web demo

Use fictional information only. No payments, deposits, transfers, blockchain operations or airtime purchases leave the browser. Receipts are illustrative. No accounts, bank connections, password security or production settlement are provided.

## Start

Run `python3 server.py` with Python 3.10 or newer. Open http://127.0.0.1:8788 in your browser. No Python packages are required for the app. The local server binds to loopback and caches requested public quotes for five minutes. For static hosting serve index.html, style.css, app.js, manrope.woff2 and the license files on the same dedicated HTTPS origin. Static hosting uses direct quote requests subject to provider availability and browser restrictions.

## Use

The seven initial balances and example activity are synthetic. The total converts all holdings to the selected display currency. A send debits only the selected wallet. An alias represents a fictional external recipient. A swap debits one wallet and credits another. Fees are manually entered demo amounts. Airtime credits 3% cashback rounded to the nearest kobo. Each confirmation saves the updated wallets and activity as one browser storage record. Open an activity row to download a receipt or change its category. Spending uses the current rate and excludes swap entries.

Rates start with the Android sample values. Refresh contacts ExchangeRate-API (https://www.exchangerate-api.com) and CoinGecko (https://www.coingecko.com) for public data only. Rates may be delayed. No wallet or chat content is sent. Insights are hypothetical business scenarios. The assistant uses local keyword matching.

Data is unencrypted and specific to your browser profile and origin. Use one tab at a time. Clearing site data or resetting the demo discards records. CSV exports are for reference, not a restorable backup. Use a separate origin for testing.

## Tests

With Python Playwright and Chromium installed at /usr/bin/chromium, run tests/flows.py and tests/quotes.py against a static server started with python3 -m http.server 8777 --bind 127.0.0.1 in this directory. tests/live.py uses server.py and requires internet access.

## Distribution boundary

Use a dedicated demo origin and fictional data. Keep the demo label visible. Test blocked storage and provider outages before demonstrations. The browser honours HTTP 429 retry delays during the session, defaulting to one minute when no usable delay is exposed. There is no shared quota manager, authentication or settlement service. A passing browser test does not authorize use with funds or identity information.
