# Nigerian FX and payout integration contract (proposed, not connected)

The UK collection provider is Tink; the second provider must be contracted and permitted to conduct the intended Nigerian remittance service. Apex-Pay does not custody funds. Before coding a live adapter, obtain the partner's official API/sandbox docs, verified commercial/settlement terms, supported recipient KYC rules and regulator permissions.

## Partner-side contract
- `quote`: immutable quote identifier, source GBP integer pence, fee pence, destination NGN integer kobo, decimal exchange rate, provider timestamp and expiry. Reject expired quotes and currency/amount mismatch.
- `verify_beneficiary`: provider-hosted/authorised account verification, opaque beneficiary ID returned, minimal personal data in Apex backend.
- `submit_payout`: authenticated server-to-server, unique idempotency key, reconciled collection reference, valid partner quote and beneficiary token. Never issue until verified receipt and reconciliation, screening and controls pass. Unknown response must not trigger blind retries.
- `get_payout`: provider-signed or authenticated status, exact money, immutable provider transaction reference. State mapping reviewed against provider documentation.
- `webhooks`: verify signatures over original bytes, reject duplicate event IDs and out-of-order state regressions; reconcile with authoritative GET before ledger posting.
- `refund/reversal`: controlled operator flow with authorisation, traceability and customer notification; no duplicate refund/payout.
- `reconciliation`: compare bank settlement and partner statements with immutable double-entry records, using exception queue and human review.

## State separation
Quote -> collection intent -> consent -> collection observed -> reconciled collection -> payout requested -> payout confirmed or exception/refund.
Present implementation ends at **collection observed (sandbox)**; payout is always NOT_CONNECTED. A browser redirect, a UK SENT status or a UK settled observation is never proof of Nigerian payout. No provider-specific payout implementation can be written or tested until the partner is named and its contract is verified.

## Acceptance evidence
Reproducible signed webhook replay/forgery tests; amount and currency mismatch tests; duplicate requests; timeout before/after provider acceptance; partial failures and reconciliation; revocation/cancellation; status/regression; independent security review; confirmed payout from approved sandbox followed by an approved controlled production test.
