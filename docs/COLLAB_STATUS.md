# Collaboration status — Apex Pay sandbox prototype

This file is for partner review. It contains no secrets and no personal account data.

## Label

Apex Pay is a **sandbox prototype**. It is not an authorised payment service. No real money, customer funds, card data or live KYC are in scope.

## Architecture

- One backend: Next.js route handlers under `/api/v1`, with PostgreSQL.
- Two thin clients: the Next.js website and the Android app.
- Web sign-in uses the host platform identity helper. The Android client uses handle + password, bcrypt hashes, and short-lived bearer sessions.
- Payments, KYC and cards sit behind sandbox-only adapters. The server refuses to start if sandbox mode is off or a non-sandbox adapter is configured.
- Schema changes go through `web/migrations/*.sql`.
- OpenAPI: `docs/openapi.yaml`.

Balances are not stored as editable fields. They are sums of journal entries. Corrections use reversing entries.

## API contract

See `docs/openapi.yaml`. Important rules:

- Money fields are integer minor units (`amount_minor`).
- Transfers and funding require an idempotency key.
- Lookups are scoped to the signed-in owner.
- Every response is sandbox-labelled.

## Done

- Marketing pages: home, features, about, contact, privacy, terms, sandbox disclaimer.
- Waitlist signup stays off unless `ALLOW_PUBLIC_WAITLIST` is set. Local `npm run dev` and the test setup set that flag. Without it, the form is hidden, the page shows “Waitlist opening soon”, and `POST /api/v1/waitlist` returns 403.
- About credits Prince Festus, Founder, and states that Apex Pay is a Lumina Tech product.
- Sandbox wallet flows: onboarding, balances, add test funds, send/receive, activity, indicative FX, CSV statement.
- Ledger tests for double-entry, idempotency, concurrency and reversals.
- Android thin client with application id `com.luminatech.apexpay` (changeable).

## Open

- Private preview first; public marketing publish is a later owner decision.
- Android debug builds can talk to a local API. A published private web host still sits behind platform sign-in, so a native client cannot call that private origin without a separate reachable API host.
- No live FX, bank, card or KYC providers.
- Rate limits are stored in the app database and are process-safe for this prototype, not a global edge control.
- Session CSRF tokens are cookie-bound; they are not rotated on every request.
- No independent security certification.
- TODO: before the waitlist is re-enabled on a deployment, publish a final privacy notice with a real contact, set a retention period for waitlist emails, and add an explicit PECR consent checkbox.

## How to run

```sh
# PostgreSQL database named apex_pay, then:
cd web
npm ci
ALLOW_PUBLIC_REGISTER=true ALLOW_PUBLIC_WAITLIST=true DATABASE_URL=postgresql://USER:PASSWORD@127.0.0.1:5432/apex_pay npm run dev
```

Open `http://127.0.0.1:3000`. The wallet is at `/app`.

Local and development servers may seed handles `alice` and `bob`. Published deployments do not seed those demo accounts.

```sh
cd web && npm test
cd web && npx playwright test
./gradlew :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
```

## How to contribute

Use a separate branch. Keep sandbox mode on. Do not add live payment, KYC or card adapters. Do not commit secrets.
