"""Exact amounts and indicative sandbox quote calculations."""
from decimal import Decimal, ROUND_HALF_UP

MIN_PENCE = 100
MAX_PENCE = 100_000
# Model only. Not a live or executable rate.
SANDBOX_NGN_PER_GBP = Decimal("1800.00")
SANDBOX_FEE_PENCE = 100

def quote(send_pence: int) -> dict:
    if type(send_pence) is not int or not MIN_PENCE <= send_pence <= MAX_PENCE:
        raise ValueError("Sandbox amounts must be £1–£1,000 in integer pence")
    receive_kobo = int((Decimal(send_pence) * SANDBOX_NGN_PER_GBP)
                       .quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    return {"send_pence": send_pence, "fee_pence": SANDBOX_FEE_PENCE,
            "total_pence": send_pence + SANDBOX_FEE_PENCE,
            "receive_kobo": receive_kobo, "rate": str(SANDBOX_NGN_PER_GBP),
            "source_currency": "GBP", "destination_currency": "NGN",
            "indicative": True, "payout_enabled": False}
