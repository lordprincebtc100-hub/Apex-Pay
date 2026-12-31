/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { CURRENCY_META, isCurrency, type Currency } from "./config";

export function assertMinor(amount: unknown): number {
  if (typeof amount !== "number" || !Number.isInteger(amount)) {
    throw new Error("Amount must be an integer number of minor units");
  }
  if (!Number.isSafeInteger(amount)) {
    throw new Error("Amount is outside the safe integer range");
  }
  return amount;
}

export function parseMinorTotal(value: string | number | bigint): number {
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new Error("Ledger total is outside the safe integer range");
    }
    return value;
  }
  const text = typeof value === "bigint" ? value.toString() : value;
  if (!/^-?\d+$/.test(text)) throw new Error("Ledger total is not an integer");
  const total = BigInt(text);
  if (total > BigInt(Number.MAX_SAFE_INTEGER) || total < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new Error("Ledger total is outside the safe integer range");
  }
  return Number(total);
}

export function assertPositiveMinor(amount: unknown): number {
  const value = assertMinor(amount);
  if (value <= 0) throw new Error("Amount must be a positive integer");
  if (value > 100_000_000) throw new Error("Amount exceeds the sandbox maximum");
  return value;
}

export function assertCurrency(value: unknown): Currency {
  if (typeof value !== "string" || !isCurrency(value)) {
    throw new Error("Unsupported currency");
  }
  return value;
}

export function formatMinor(amountMinor: number, currency: Currency): string {
  const meta = CURRENCY_META[currency];
  const sign = amountMinor < 0 ? "-" : "";
  const abs = Math.abs(amountMinor);
  const whole = Math.trunc(abs / 10 ** meta.minor);
  const frac = String(abs % 10 ** meta.minor).padStart(meta.minor, "0");
  return `${sign}${meta.symbol}${whole}.${frac}`;
}

export function parseMajorToMinor(input: string, currency: Currency): number {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    throw new Error("Enter an amount with up to two decimal places");
  }
  const [whole, frac = ""] = trimmed.split(".");
  const minor = CURRENCY_META[currency].minor;
  const padded = (frac + "0".repeat(minor)).slice(0, minor);
  return assertPositiveMinor(Number(whole) * 10 ** minor + Number(padded));
}
