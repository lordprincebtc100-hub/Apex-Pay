# Apex-Pay — UK → Nigeria remittance engineering

A native Android sandbox and a separate authenticated Tink Open Banking sandbox service. The production target is UK GBP collection and Nigerian NGN payout. **No live payment, stored value, FX execution or Nigerian payout is enabled.**

## What ships in the pilot

- Original Kotlin/Compose local synthetic-wallet functions, currency reference rates, demo activity and labelled PDF exports.
- A simplified pilot navigation; unsupported services and simulated biometric/security approvals were removed from the shipped UI. Earlier UI remains in Git history.
- A Remit tab that opens an operator-configured HTTPS browser portal. Identity and Tink consent occur in the browser, not in the Android app; API credentials never enter the APK.
- Python/FastAPI sandbox API and optional OIDC browser portal, integer-pence/kobo indicative quote calculation, expiring quotes, owner-scoped requests, durable idempotency reservation, Tink one-time payment request and server-side status retrieval.
- A locked payout status: even UK collection settlement status cannot trigger or imply NGN payout.
- Gradle 9.3.1 wrapper with official distribution checksum, SDK 36, Java 17 targets, debug and unsigned release build path, optional owner-supplied release signing and GitHub quality workflows.

## Build Android

Install JDK 17 and Android SDK platform 36/build tools 36.0.0. On a provisioned workstation:

```sh
./gradlew :app:assembleDebug :app:testDebugUnitTest :app:lintDebug :app:bundleRelease
```

Run `./gradlew :app:connectedDebugAndroidTest` with an emulator or device. Set `APEX_PORTAL_URL` to the approved HTTPS sandbox portal ending in `/portal` before building to enable the browser handoff. Blank means safely disabled. Do not sign or distribute the build as a live financial service.

See [deployment and integration guide](docs/DEPLOYMENT.md), [provider contract](docs/PAYOUT_CONTRACT.md) and [verification matrix](docs/QUALITY_GATE.md). The project has not been certified or licensed. This work is newly AI-assisted engineering dated 28 December 2026, with the original source restored from the user-provided archive; no historical activity or adoption is implied.
