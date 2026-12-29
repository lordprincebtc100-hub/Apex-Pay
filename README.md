# Apex-Pay — Android and web fintech demo

The [web app](web/README.md) runs locally with Python 3.10 or later. From the repository root, run `python3 web/server.py` and open [Apex Pay](http://127.0.0.1:8788). The web and Android demos keep separate simulated balances.

## Explore the implementations

| Track | What to inspect | Verification |
| --- | --- | --- |
| [Web wallet](web/) | Browser balances, swaps and receipts | [Browser scenarios](web/tests/flows.py) |
| [Android](app/) | Kotlin, Compose and Room | [Review notes](docs/REVIEW.md) |
| [Sandbox backend](https://github.com/lordprincebtc100-hub/Apex-Pay/tree/review/apex-stripe-sandbox/backend) | Separate Tink and Stripe experiments | [Billing tests](https://github.com/lordprincebtc100-hub/Apex-Pay/blob/review/apex-stripe-sandbox/backend/tests/test_billing.py) · [Setup](https://github.com/lordprincebtc100-hub/Apex-Pay/blob/review/apex-stripe-sandbox/backend/STRIPE.md) |

The backend is on a separate review branch. Its local tests simulate Stripe responses and check webhook signatures. A successful return from a browser flow cannot establish payment or payout. The review branch keeps Nigerian payouts disabled.

[Explore the analytics portfolio](https://github.com/lordprincebtc100-hub/data-analysis-portfolio)

## Android app

A Kotlin/Jetpack Compose prototype for synthetic wallets, transaction categorisation, currency-rate visualisation and scenario analysis. The source was restored from the supplied Apex-Pay archive (archive comment identifies `f9371b3c50e7febb2f2f688ba4874e31f7851d3a`); this is not the original Git history. This review is new work.

**Demo only.** No real money, bank account, crypto settlement, identity verification, lending, gift-card payout or compliance provider is connected. Do not enter real financial or identity data. Security and biometric settings are illustrative, not validated controls. Revenue and adoption figures are scenario assumptions, not business results.

## Architecture

Compose screens → ApexViewModel → ApexRepository → Room DAO and local database. Market-data Retrofit clients retrieve public FX and crypto quotes. The assistant is offline; no user-entered chat or financial context is transmitted by that flow. Gemini client source is retained for reference only.

## Run locally

Open this project in Android Studio; install the SDK requested in `app/build.gradle.kts` (compile SDK 36 minor API 1) and a JDK/Gradle compatible with the declared AGP 9.1.1. The supplied archive has no Gradle wrapper. CI uses JDK 21 for API 36 Robolectric and Gradle 9.3.1. With that Gradle installation run the commands below, or generate a verified wrapper first and use ./gradlew.

```sh
gradle --no-configuration-cache :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
gradle --no-configuration-cache :app:connectedDebugAndroidTest
```

The second command requires an emulator or physical device. No real credentials are needed for the demo. On a device with an older demo installation, clear app storage before use to remove previously stored example information; this deletes local demo data.

## Manual verification on a demo device

Use a fresh synthetic wallet and record the starting balance and transaction count. Run each check separately and compare the result with the table. These are expected behaviours pending device testing.

| Check | Action | Expected evidence |
| --- | --- | --- |
| Input validation | Attempt a zero-value transfer | Balance and transaction count stay unchanged |
| Persistence | Complete one valid demo deposit and reopen the app | The credited amount persists and the deposit appears once |
| Rate refresh | Refresh quotes after recording wallet units | A successful refresh preserves wallet units even if the displayed fiat value changes |
| Offline assistant | Enable airplane mode and ask a sample question | The assistant returns a local response without a network connection |

Record the commit, Android API level, device model and observed result for each check. Use fictional data in screenshots.

## Review

See [technical audit and validation](docs/REVIEW.md). The fixes are not an independent security certification. Build, Android tests and runtime verification remain required.

## Quote resilience

The optional local web server caches complete USD and NGN quote pairs for five minutes and pauses refreshes after provider errors, using a bounded one-minute to 24-hour cooldown when upstream rate-limit or outage responses provide Retry-After. Invalid quotes leave the prior wallet state untouched. Displayed prices are indicative and unsuitable for settlement. Run `cd web && python3 -m unittest discover -s tests` for offline provider tests.
