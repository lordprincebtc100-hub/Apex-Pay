# Sandbox deployment and production onboarding

## Sandbox backend
1. Create a Tink Console **sandbox** application with `payment:read,payment:write`, UK market and approved Demo Bank provider. Confirm the test recipient data, account type, merchant configuration and input provider identifier in Console. Never use live credentials or real recipient details with this service.
2. Configure an HTTPS OIDC identity provider. Register the API audience/scope `apex:sandbox` and the portal confidential client, redirect URI ending in `/portal/oidc-return`, and approved tester subjects. The API verifies issuer, audience, expiry, subject and scope using RS256/JWKS; the portal uses authorization code with PKCE, nonce and state, secure HttpOnly session cookie and CSRF checks. No tokens are stored in the Android app.
3. Copy `backend/.env.example` to a private environment configuration. Populate through a secrets manager; do not commit keys. Use the approved sandbox Tink return URI ending in `/tink/return`, and confirm Console has that exact HTTPS URI. Configure the portal callback separately.
4. Build and run locally in a trusted sandbox:

```sh
cd backend
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
docker build -t apex-pay-sandbox .
docker volume create apex-sandbox-db
docker run --rm --env-file /secure/apex-sandbox.env -p 127.0.0.1:8080:8080 \
  --mount source=apex-sandbox-db,target=/data apex-pay-sandbox
```

Terminate TLS on a trusted reverse proxy for the sandbox, limit access to authorised testers and apply request size/rate limits. SQLite storage is deliberately single-host sandbox only, not a production settlement database. Back up only synthetic state. Do not store real identity, bank or card details. Open `/healthz` for configuration health and `/portal` for a browser integration flow. No successful redirect is payment evidence: refresh through the server. Tink status observations are not FX execution or proof of Nigerian payout. A timed-out creation is marked uncertain; reconcile in Console instead of retrying a new request.

## Android distribution
- Build with the approved HTTPS sandbox portal endpoint (`APEX_PORTAL_URL=https://your-host/portal`).
- Verify automated checks and install debug APK on a test device.
- GitHub Actions quality workflow builds debug APK and unsigned AAB only on success. Instrumented tests must also pass on a real emulator/device.
- For signing, create a GitHub environment named `sandbox-release` with reviewers. Add owner-controlled secrets `ANDROID_UPLOAD_KEYSTORE_B64`, `ANDROID_STORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`; set environment variable `APEX_PORTAL_URL`. Do not paste keys in a chat or commit them.
- Run the manually triggered Signed sandbox bundle workflow. Confirm upload key and package identity in Play Console before distributing a signed sandbox internal-test build. No actual Play publication is automated.

## Production must not be enabled until
- UK regulatory operating model and permissions confirmed with specialist counsel and the approved provider (collection is not remittance permission). FCA guidance: https://www.fca.org.uk/firms/consider-if-you-provide-payment-services .
- Nigeria payout partner confirmed against current CBN licensed IMTO list: https://www.cbn.gov.ng/PaymentsSystem/InternationalMoneyTransferOperators.html . Contract, FX quote, fee disclosure, customer support, settlement and dispute responsibilities agreed.
- Tink production scope and merchant/settlement account approved; sandbox provider switched only after compliance approval in a new reviewed implementation.
- Production OIDC, MFA, customer verification/sanctions controls, device security, data retention/privacy controls, fraud/risk monitoring, independent test and secure production environment verified.
- Server-controlled double-entry accounting and regulated safeguarding/settlement, Postgres high-availability database, immutable audit and reconciliation, signed provider webhooks, durable outbox, idempotency and manual review, incident and disaster recovery tested.
- Real provider sandbox contract and end-to-end failure scenarios tested; legal/security and operational acceptance signed.

The implementation intentionally refuses `APEX_MODE=production`. Never bypass that gate; production needs separate implementation and release review.
