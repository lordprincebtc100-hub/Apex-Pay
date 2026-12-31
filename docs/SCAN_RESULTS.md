# Scan results

Date: 31 December 2026. These scans cover the sandbox prototype branch.

## npm audit (`web/`)

`npm audit --omit=dev` reported **0 vulnerabilities** after pinning `postcss` to `8.5.35` through `overrides`.

## Secret scan

A repository search for common live-key patterns (`AIza`, private key blocks, `sk_live`, AWS access key ids) found no matches in tracked source.

## Android

- `assembleDebug`, `testDebugUnitTest` and `lintDebug` completed successfully.
- Destructive Room migration is no longer present.
- Release minify is enabled.

## Limits

These checks are not a penetration test or an independent certification.
