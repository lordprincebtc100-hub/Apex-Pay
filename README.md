# Apex Pay — sandbox prototype

**Sandbox: test money only, not an authorised payment service.**

Apex Pay is a Lumina Tech product. This repository is a sandbox prototype for review. It does not move real money, hold customer funds, store card numbers or run live KYC.

## What you can run

| Surface | Path | Role |
| --- | --- | --- |
| Marketing site and wallet | [`web/`](web/) | Next.js pages plus the versioned `/api/v1` backend |
| Android client | [`app/`](app/) | Thin client of the same API |
| API contract | [`docs/openapi.yaml`](docs/openapi.yaml) | OpenAPI 3 spec |
| Collaboration notes | [`docs/COLLAB_STATUS.md`](docs/COLLAB_STATUS.md) | Architecture, done/open, run instructions |

The website home, features, about, contact, privacy, terms and sandbox pages sit in front of the wallet at `/app`.

## Local run

1. Start PostgreSQL and create a database, for example `apex_pay`.
2. From `web/`:

```sh
npm ci
ALLOW_PUBLIC_REGISTER=true ALLOW_PUBLIC_WAITLIST=true DATABASE_URL=postgresql://USER:PASSWORD@127.0.0.1:5432/apex_pay npm run dev
```

3. Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

If `DATABASE_URL` is unset, local development uses an in-process PGlite database. Published hosting requires the declared Postgres database.

Local and development servers may seed handles `alice` and `bob` for sandbox transfers. That seed does not run on a published deployment. Do not treat any local demo password as a published credential.

## One-command verification

```sh
./scripts/verify.sh
```

That script installs web dependencies if needed, runs backend tests, builds the website, and runs Android `assembleDebug`, unit tests and lint.

## Android

Application id: `com.luminatech.apexpay` (changeable). Release builds enable R8 minify. The app stores session tokens in encrypted preferences and treats the server as the source of balances.

Debug builds may call a local HTTP API on the emulator loopback addresses listed in the network security config. Release builds are HTTPS only.

```sh
./gradlew :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
```

Point a debug build at a reachable API with `-PapexApiBaseUrl=https://your-host`.

## Sandbox rules

- `SANDBOX_MODE` defaults to on. The server refuses to start in live mode.
- Payment, KYC and card adapters have only sandbox implementations.
- Loans, BNPL, CBDC, DeFi, cheque deposits, gift cards, live KYC and live cards stay **not available**.

## Threat-model gaps that remain

- This is not a certified payment system and has no regulated partner.
- A private published website is reachable only after platform sign-in. The Android client needs a separately reachable API host to share that deployed ledger.
- Rate limiting is application-level, not a dedicated edge WAF.
- Sandbox FX uses fixed fictional rates, not quotes.
- Demo handles and the local database password in developer docs are for sandbox use only.
- Dependency review is part of the pull request; it is not a full penetration test.
- Waitlist emails are stored so the owner can contact people about Apex Pay. See the privacy notice.

## Licence

Mozilla Public License 2.0. See [`LICENSE.txt`](LICENSE.txt).
