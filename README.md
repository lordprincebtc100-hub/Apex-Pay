# Apex Pay — sandbox web and Android

Apex Pay is a sandbox wallet. Test money only. The company has no FCA authorisation and no regulated payment partner, so this software does not move real money, hold customer funds, store card data, or run live KYC.

Every screen shows: **Sandbox: test money only, not an authorised payment service.**

`APEX_MODE` defaults to `sandbox`. Any other value blocks money movement.

## What runs where

| Track | Role |
| --- | --- |
| [`web/`](web/) | Next.js app and the server-authoritative ledger API |
| [`app/`](app/) | Android client of the same API |
| [`legacy/web-demo/`](legacy/web-demo/) | Previous browser demo, kept for reference |

The published web app uses Grok Bot sign-in. The Android app pairs with a one-time code created in web Settings, then sends a device bearer token that the server checks on every request.

## Local web

```sh
cd web
npm install
env -u DATABASE_URL npm run dev
```

Open http://127.0.0.1:3000. Without `DATABASE_URL`, the app uses local PGlite. With `DATABASE_URL`, it uses Postgres.

```sh
cd web
DATABASE_URL=postgres://apex:apex@127.0.0.1:5432/apex_pay_test npm test
npm run build
npx playwright test
```

## Android

Application ID: `com.luminatech.apexpay` (changeable). Release builds enable R8 minify and resource shrinking.

```sh
./gradlew :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
```

Point a debug build at a backend with `APEX_API_BASE_URL`. Debug builds allow cleartext only so a local emulator can reach `http://10.0.2.2:3000`.

## Sandbox flows

Working against the ledger: onboarding without ID documents, wallet balances in integer minor units, add test funds, send and receive between handles, activity, indicative quotes and swaps, CSV statements.

Not available: loans, BNPL, CBDC, DeFi, cheque deposits, gift cards.

## Threat-model gaps that remain

- This is not an authorised payment service and must not be used with real funds or real identity documents.
- The published web app is private. The Grok Build gate admits a signed-in owner (and granted API keys). A native Android client cannot complete that browser gate by itself. Pairing works when the API is reachable; on the private published host, phone access may still stop at the platform sign-in page. The owner can use the web app immediately, run the backend locally for the APK, or later decide whether a reachable API host is acceptable.
- Device tokens are bearer secrets. Anyone who copies a token can act as that paired account until the session is revoked. There is no hardware-backed attestation.
- Rate limits are stored in Postgres and are per time window, not a global WAF.
- Quotes come from public providers or a labelled fallback. They are indicative and unused for settlement.
- Preview identity on a developer machine is simulated. The published app trusts only the platform identity header.
- There is no independent security audit, penetration test, or formal key ceremony.
- Android EncryptedSharedPreferences is used for the device token; it is not a claim of end-to-end banking security.
- Logs avoid tokens, but operators with database access can read ledger rows.
- Sandbox counterparties (`sandbox.ada`, `sandbox.chidi`) are simulated users, not real customers.

## Licence

Mozilla Public License 2.0. See [LICENSE.txt](LICENSE.txt).
