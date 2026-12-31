import { CURRENCIES, type CurrencyCode } from "./config";

const AMOUNT_RE = /^(0|[1-9]\d*)(\.\d+)?$/;

export function isCurrency(value: string): value is CurrencyCode {
  return value in CURRENCIES;
}

export function parseMajorToMinor(raw: string, currency: CurrencyCode): bigint {
  const trimmed = raw.trim();
  if (!AMOUNT_RE.test(trimmed)) {
    throw new Error("Enter a positive amount using digits and an optional decimal point.");
  }
  const scale = CURRENCIES[currency].scale;
  const [whole, fraction = ""] = trimmed.split(".");
  if (fraction.length > scale) {
    throw new Error(`Use at most ${scale} decimal places for ${currency}.`);
  }
  const minor = BigInt(whole + fraction.padEnd(scale, "0"));
  if (minor <= 0n) {
    throw new Error("Amount must be greater than zero.");
  }
  if (minor > 10n ** 18n) {
    throw new Error("Amount is outside the allowed range.");
  }
  return minor;
}

export function parseMinor(raw: string | number | bigint): bigint {
  const value = typeof raw === "bigint" ? raw : BigInt(String(raw));
  if (value <= 0n) {
    throw new Error("Amount must be greater than zero.");
  }
  if (value > 10n ** 18n) {
    throw new Error("Amount is outside the allowed range.");
  }
  return value;
}

export function formatMinor(amount: bigint, currency: CurrencyCode): string {
  const scale = CURRENCIES[currency].scale;
  const negative = amount < 0n;
  const abs = negative ? -amount : amount;
  const unit = 10n ** BigInt(scale);
  const whole = abs / unit;
  const fraction = (abs % unit).toString().padStart(scale, "0");
  const trimmed = fraction.replace(/0+$/, "");
  const body = trimmed.length === 0 ? `${whole}.00` : `${whole}.${trimmed.padEnd(Math.min(2, scale), "0")}`;
  return `${negative ? "-" : ""}${body}`;
}

export function minorToJson(amount: bigint): string {
  return amount.toString();
}
