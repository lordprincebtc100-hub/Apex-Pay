"""Tink UK sandbox client. Never enables a live bank or Nigerian payout."""
from dataclasses import dataclass
from decimal import Decimal
import json
import re
from urllib.parse import urlencode
import httpx

class ProviderError(Exception):
    """Provider call failed; details are deliberately not sent to the customer."""

@dataclass(frozen=True)
class TinkConfig:
    client_id: str
    client_secret: str
    recipient_name: str
    recipient_account: str
    recipient_account_type: str
    demo_provider: str
    redirect_uri: str
    merchant_id: str = ""

    def __post_init__(self):
        if not all((self.client_id, self.client_secret, self.recipient_name,
                    self.recipient_account, self.demo_provider, self.redirect_uri)):
            raise ValueError("Missing Tink sandbox configuration")
        if not self.redirect_uri.startswith("https://"):
            raise ValueError("Use an HTTPS callback approved in Tink Console")
        if self.recipient_account_type not in {"sort-code", "bban", "iban"}:
            raise ValueError("Unsupported recipient account type")
        if not re.fullmatch(r"[a-zA-Z0-9_-]{1,100}", self.demo_provider):
            raise ValueError("Invalid provider identifier")

class TinkSandbox:
    def __init__(self, config: TinkConfig, transport=None):
        self.config = config
        self.http = httpx.Client(base_url="https://api.tink.com", timeout=15,
                                 follow_redirects=False, transport=transport)
    def close(self):
        self.http.close()

    def _token(self):
        response = self.http.post("/api/v1/oauth/token", data={
            "client_id": self.config.client_id, "client_secret": self.config.client_secret,
            "grant_type": "client_credentials", "scope": "payment:read,payment:write"})
        response.raise_for_status()
        return response.json()["access_token"]

    def create(self, payment_id: str, total_pence: int) -> tuple[str, str]:
        # Decimal rendered as an exact JSON number; no binary floating-point arithmetic.
        reference = "APX" + payment_id.replace("-", "")[:12].upper()
        payload = {"currency": "GBP", "market": "GB", "paymentScheme": "FASTER_PAYMENTS",
            "recipientName": self.config.recipient_name,
            "recipient": {"accountNumber": self.config.recipient_account,
                          "accountType": self.config.recipient_account_type},
            "remittanceInformation": {"type": "UNSTRUCTURED", "value": reference},
            "metadata": {"apexSandboxId": payment_id}}
        if self.config.merchant_id:
            payload["merchantId"] = self.config.merchant_id
        body = json.dumps(payload, separators=(",", ":"))
        body = body[:-1] + ',"amount":' + format(Decimal(total_pence) / 100, ".2f") + '}'
        try:
            token = self._token()
            r = self.http.post("/api/v1/payments/requests",
                content=body, headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
            r.raise_for_status()
            provider_id = r.json()["id"]
            if not isinstance(provider_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,128}", provider_id):
                raise ValueError("Unexpected payment ID")
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            raise ProviderError("Tink sandbox request failed or outcome unknown") from exc
        # Provider name must be copied from the user's UK sandbox Console/link builder.
        link = "https://link.tink.com/1.0/pay/?" + urlencode({
            "client_id": self.config.client_id, "redirect_uri": self.config.redirect_uri,
            "market": "GB", "locale": "en_GB", "payment_request_id": provider_id,
            "input_provider": self.config.demo_provider})
        return provider_id, link

    def status(self, provider_id: str, total_pence: int) -> str:
        try:
            token = self._token()
            r = self.http.get(f"/api/v1/payments/requests/{provider_id}/transfers",
                              headers={"Authorization": "Bearer " + token})
            r.raise_for_status()
            transfers = json.loads(r.text, parse_float=Decimal)["paymentRequestCreatedTransfers"]
            if not transfers:
                return "AWAITING_CONSENT"
            # More than one transfer or amount/currency mismatch requires operator review.
            if len(transfers) != 1:
                return "REVIEW_REQUIRED"
            t = transfers[0]
            if t["currency"] != "GBP" or Decimal(str(t["amount"])) * 100 != total_pence:
                return "REVIEW_REQUIRED"
            status = t["status"]
            return {
                "AWAITING_CREDENTIALS": "AWAITING_CONSENT", "CREATED": "AWAITING_CONSENT",
                "SENT": "COLLECTION_SENT", "SETTLED_PAYER": "COLLECTION_SENT",
                "SETTLED": "COLLECTION_OBSERVED", "SETTLED_PAYEE": "COLLECTION_OBSERVED",
                "CANCELLED": "CANCELLED", "FAILED": "FAILED"
            }.get(status, "REVIEW_REQUIRED")
        except (httpx.HTTPError, ValueError, KeyError, TypeError) as exc:
            raise ProviderError("Tink sandbox status unavailable") from exc
