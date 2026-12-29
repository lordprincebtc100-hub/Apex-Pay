# Apex-Pay Stripe sandbox

The authenticated browser portal handles standalone service billing and UK merchant onboarding. Android can open the existing portal. No Stripe secret belongs in the APK, browser, GitHub or chat. The Stripe plugin's authorisation does not supply server credentials.

## Enable in a private test deployment

1. Follow the existing portal setup in ../docs/DEPLOYMENT.md. Keep APEX_MODE=sandbox and PORTAL_ENABLED=true. Install requirements.txt. Use a persistent SQLite database dedicated to this sandbox and OIDC issuer.
2. Use a server secrets manager for STRIPE_SECRET_KEY (sandbox only) and STRIPE_WEBHOOK_SECRET (the matching endpoint signing secret). Set STRIPE_SANDBOX_ACCOUNT_ID to the private **Apex-Pay Sandbox** account ID. Startup checks the Stripe account before accepting billing traffic. Leave STRIPE_SANDBOX_ENABLED unset until credentials are ready, then set it to true.
3. Register POST /stripe/webhook on the HTTPS portal host for platform snapshot events checkout.session.completed, checkout.session.async_payment_succeeded, checkout.session.async_payment_failed, invoice.paid, invoice.payment_failed, customer.subscription.updated and customer.subscription.deleted. Limit request size and rate at the proxy. The handler verifies the raw body and records unique events for audit. It grants no entitlements. The portal checks current Stripe status independently.
4. Keep STRIPE_PRICE_ONCE and STRIPE_PRICE_MONTHLY unset. To test charges later, use active fixed GBP sandbox Price IDs for a one-off service and a licensed monthly subscription. The invoice uses the one-off price, excludes pending items and opens a hosted page without emailing it. No prices or tax registrations are provisioned. STRIPE_AUTOMATIC_TAX defaults off. Before enabling it, confirm tax treatment, location and registrations, configure product tax codes, and collect valid billing addresses for invoice customers.
5. Configure the Stripe customer portal in the sandbox for subscription management. Enable Connect in the sandbox before testing hosted accounts v2 onboarding. Use synthetic details only. The onboarding return alone does not verify card capability. Reopen onboarding to refresh an expired link.

## Verify

Run `python -m unittest discover -s tests -v` from backend. In the deployed sandbox, sign in as an allowlisted tester and open /portal/billing. Check missing prices, then test each configured flow. Confirm the Stripe sandbox dashboard matches portal status, webhook retries leave one event, and Tink and payout records remain unchanged.

## Pilot limits

One monthly Checkout session per subject for this pilot. After expiry or cancellation use a fresh synthetic tester. If a request times out, check the Dashboard and stripe_ops before starting another. Replay the same form to reuse its operation key. Never reset the database to recover an uncertain payment. No production fulfilment, automatic reconciliation worker, remittance funding, connected account transfers, FX or Nigerian payouts. Obtain provider eligibility confirmation before using Stripe for any financial service. Keep personal transfers outside these flows.

## Deployment and independent transport test

Use one persistent Docker instance with the backend directory as build context and its Dockerfile. Route HTTPS to port 8080 and health checks to /healthz. Mount durable storage at /data writable by UID 10001, set APEX_DB_PATH=/data/apex.sqlite3 and restrict shell access. Keep TINK_SANDBOX_ENABLED=false for isolated billing tests. Supply the operator's approved OIDC configuration and tester allowlist through the hosting provider. Use a fresh random PORTAL_SESSION_SECRET with at least 32 bytes of entropy. Never copy a secrets file into the build context.

1. Deploy with Stripe disabled to establish the HTTPS hostname. Register the portal callback /portal/oidc-return with the identity provider.
2. Add payment_intent.succeeded to the sandbox snapshot event selection above, configure the matching secret and enable the Stripe portal. Check /portal/billing after sign-in.
3. From the running backend container, run `python -m apexpay.stripe_probe sandbox-probe-001` with a fresh reference for each distinct test. This manual diagnostic uses Stripe's test Visa method to simulate GBP 1.00 without creating products, catalogue prices, subscriptions or transfers. It does not run on startup.
4. The command verifies Stripe's response and waits up to 60 seconds for the corresponding signed event in the same SQLite database. If delivery times out, inspect the sandbox event, endpoint response and signing secret. Resend the original event and retry with the same reference within 24 hours. After that, reconcile manually before starting a new test.

This checks payment and webhook transport only. Full hosted Checkout, invoice and subscription testing requires separate price configuration. Keep automatic tax disabled.
