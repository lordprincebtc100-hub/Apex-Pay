# Technical review — 28 December 2026

## Changes
- Reject non-finite, zero and negative transaction amounts and invalid fees; prevent balance arithmetic overflow/no-op and check wallet type before conversion.
- Run synthetic sends, deposits, swaps, bills and airtime changes inside Room transactions, with direct reads and success callbacks after commit. Record fee and cashback entries. Respect the demo freeze flag.
- Rate refresh updates rate fields only (not wallet balances), rejects invalid/missing rates and reports completion on the UI dispatcher.
- Stop transmitting chat messages and financial context to an AI API, stop writing entered KYC identifiers, remove hardcoded sample identity.
- Disable unsupported gift card, loan, cheque, CBDC, BNPL, staking and verification actions; remove misleading compliance approvals.
- Disable automatic backup and cleartext HTTP, restrict FileProvider to receipt cache, label demo receipts, use standard debug signing and clear demo database records on reset.
- Add guardrail and projection tests; repair app label/package assertions and remove obsolete screenshot scaffold.

## Remaining work
- Build and execute Android/JUnit tests on a configured Android toolchain. This environment has Java but no Android SDK, Gradle or Kotlin compiler. No APK or device test has been produced.
- Replace Double balance and rate representations with exact currency minor units or explicit decimal precision and add a genuine immutable double-entry ledger with idempotency.
- Separate the oversized Compose screen file and ViewModel; add integration tests for concurrent transfers, rollback, migration and network failure.
- Replace demo security settings with verified controls, remove unnecessary permission/data flows, review existing local storage on upgrade and audit all UX copy.
- Measure usability and outcomes with real authorised pilot users; no deployment, traction or regulatory claims have been verified.
