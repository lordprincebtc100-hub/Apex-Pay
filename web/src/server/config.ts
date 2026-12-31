/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

export const SANDBOX_BANNER =
  "Sandbox: test money only, not an authorised payment service.";

export const CURRENCIES = ["GBP", "NGN", "USD", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const CURRENCY_META: Record<
  Currency,
  { name: string; symbol: string; minor: number }
> = {
  GBP: { name: "British pound", symbol: "£", minor: 2 },
  NGN: { name: "Nigerian naira", symbol: "₦", minor: 2 },
  USD: { name: "US dollar", symbol: "$", minor: 2 },
  EUR: { name: "Euro", symbol: "€", minor: 2 },
};

export const SESSION_TTL_MS = 15 * 60 * 1000;
export const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const TRANSFER_FEE_MINOR = 0;
export const DAILY_SEND_LIMIT_MINOR: Record<Currency, number> = {
  GBP: 50_000,
  NGN: 50_000_000,
  USD: 50_000,
  EUR: 50_000,
};

export function sandboxMode(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = (env.SANDBOX_MODE ?? "true").trim().toLowerCase();
  return raw !== "false" && raw !== "0" && raw !== "off";
}

export function isCurrency(value: string): value is Currency {
  return (CURRENCIES as readonly string[]).includes(value);
}
