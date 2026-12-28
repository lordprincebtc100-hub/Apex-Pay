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

## Manual verification on a demo device

Use a fresh synthetic wallet and record the starting balance and transaction count. Run each check separately and compare the result with the table. These are expected behaviours pending device testing.

| Check | Action | Expected evidence |
| --- | --- | --- |
| Input validation | Attempt a zero-value transfer | Balance and transaction count stay unchanged |
| Persistence | Complete one valid demo deposit and reopen the app | The credited amount persists and the deposit appears once |
| Rate refresh | Refresh quotes after recording wallet units | A successful refresh preserves wallet units even if the displayed fiat value changes |
| Remittance portal | Open Remit with a configured sandbox URL | Browser opens the restricted tester portal; payout remains disconnected |
| Unsupported services | Inspect pilot settings and Remit | No fake biometrics, KYC, loan approval or real settlement claims |

Record the commit, Android API level, device model and observed result for each check. Use fictional data in screenshots. The earlier offline-assistant device check remains in Git history; that screen is not part of this pilot build. On a device with an older demo installation, clear app storage before use to remove prior demo data; this deletes all local app data.
