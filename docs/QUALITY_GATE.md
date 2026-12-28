# Verification matrix — 28 December 2026

| Area | Engineering change | Release evidence / remaining gate |
| --- | --- | --- |
| Android build | Checksum-pinned Gradle wrapper, JDK 17, SDK 36, smaller dependency set | Local Gradle dependency resolution failed before compilation; quality CI must pass |
| UI | Pilot navigation, accessible text and clearly blocked live services, safe browser handoff | UI instrumentation source added; device test pending |
| Local synthetic ledger | Atomic demo operations, freeze, amount guards | Existing JUnit/Robolectric tests pending Android build; Double not production accounting |
| Backend quote | Integer pence/kobo and Decimal rate; five-minute quote lifetime | Unit/API tests passed, synthetic rate only |
| Provider boundary | Tink GB API request/auth/status contract, mock transport test | Real sandbox credentials, payee, provider mapping and consent run not yet verified |
| Idempotency | Durable unique quote/owner/key reservation; ambiguous creates not repeated | Sandbox API test passed; production DB/outbox/reconciliation required |
| User access | OIDC JWT validation and owner isolation, optional PKCE browser portal | Mock/negative tests only; real identity provider and live token claims pending |
| Payout | Disabled independently of collection | Tests passed; regulated Nigerian provider absent |
| Storage | SQLite sandbox single-host and Android synthetic storage | Production encrypted storage, Postgres and data retention not implemented |
| App deployment | CI build and explicit signing workflow | Actual build, emulator tests, code signing key and Google Play review pending |
| Security | OWASP MASVS-oriented scope, no live secrets in APK | Independent MASVS/ASVS assessment required; not certified |

Standard references: OWASP MASVS https://mas.owasp.org/MASVS/ ; Android target API and signing https://developer.android.com/google/play/requirements/target-sdk and https://developer.android.com/studio/publish/app-signing ; Tink one-time payment API https://docs.tink.com/resources/payments/start-payment and https://docs.tink.com/api-payment .
