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

Use a dedicated demo origin and fictional data. Keep the demo label visible. Test blocked storage and provider outages before demonstrations. The browser honours HTTP 429 and HTTP 503 with Retry-After during the session, displays the retry delay on the first failure, and bounds its cooldown to one minute through 24 hours. The local quote proxy honours upstream 429/503 Retry-After seconds or HTTP dates, using a bounded one-minute to 24-hour cooldown and forwarding the remaining delay to callers; expired cached data is not returned during failed refreshes. No quote is valid for real settlement. There is no shared quota manager, authentication or settlement service. A passing browser test does not authorize use with funds or identity information.

### Synthetic customer acceptance checklist

Use only invented wallet and receipt data, never real bank, card, identity or payment information. These criteria are proposed tests, not observed customer outcomes.

| Scenario | Expected result |
| --- | --- |
| Valid quote refresh | Both provider responses validate as one pair; wallet units are unchanged. |
| Malformed or unavailable provider | Current wallet units and previous indicative rate timestamp remain unchanged. |
| Rate limit or outage with Retry-After | Repeated clicks during the cooldown do not send another quote request; retry is available after the delay. |
| Local receipt download | Receipt visibly says DEMO ONLY; neither receipt nor callback proves a real transfer. |
| Account separation | The browser demo has no account-based isolation. Signed-in sandbox testing is a separate release gate: two synthetic identities must not see one another's records, and signed-out access must fail. |
| Reconcile status | A separate sandbox test must distinguish simulated collection, unknown/failed states and payout; duplicate callbacks must not create a second transaction. No Nigerian payout is represented by this browser demonstration. |

Record build commit, browser/version, test case, observed pass/fail, task completion time and consent for any feedback. Do not report usage or customer adoption from this automated checklist.
