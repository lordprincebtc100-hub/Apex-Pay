export const SANDBOX_BANNER =
  "Sandbox: test money only, not an authorised payment service.";

export const APEX_MODE = (process.env.APEX_MODE ?? "sandbox").trim().toLowerCase();

export function assertSandboxMode(): void {
  if (APEX_MODE !== "sandbox") {
    throw new Error("Live mode is disabled. Apex Pay has no FCA authorisation.");
  }
}

export const CURRENCIES = {
  NGN: { scale: 2, name: "Nigerian naira", symbol: "₦", kind: "fiat" },
  USD: { scale: 2, name: "US dollar", symbol: "$", kind: "fiat" },
  GBP: { scale: 2, name: "British pound", symbol: "£", kind: "fiat" },
  EUR: { scale: 2, name: "Euro", symbol: "€", kind: "fiat" },
  BTC: { scale: 8, name: "Bitcoin", symbol: "₿", kind: "crypto" },
  USDT: { scale: 6, name: "Tether", symbol: "₮", kind: "crypto" },
  ETH: { scale: 8, name: "Ethereum", symbol: "Ξ", kind: "crypto" },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;

export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];

export const DISABLED_FEATURES = [
  { id: "loans", label: "Loans" },
  { id: "bnpl", label: "Buy now, pay later" },
  { id: "cbdc", label: "CBDC wallets" },
  { id: "defi", label: "DeFi / staking" },
  { id: "cheques", label: "Cheque deposits" },
  { id: "giftcards", label: "Gift cards" },
] as const;

export const MAX_SANDBOX_FUND_MINOR: Record<CurrencyCode, bigint> = {
  NGN: 50_000_000n, // ₦500,000.00
  USD: 1_000_000n,
  GBP: 1_000_000n,
  EUR: 1_000_000n,
  BTC: 100_000_000n, // 1 BTC
  USDT: 10_000_000_000n,
  ETH: 10_000_000_000n,
};
