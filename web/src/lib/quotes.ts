import { CURRENCIES, type CurrencyCode } from "./config";
import { sql } from "./db";
import { AppError } from "./errors";

type QuotePayload = {
  fetchedAt: string;
  source: string;
  indicative: true;
  ratesToNgn: Record<CurrencyCode, string>;
};

const FALLBACK: Record<CurrencyCode, string> = {
  NGN: "1",
  USD: "1600",
  GBP: "2000",
  EUR: "1750",
  BTC: "160000000",
  USDT: "1600",
  ETH: "5000000",
};

let memory: { payload: QuotePayload; expires: number; retryAt: number } | null = null;

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) {
    const retry = response.headers.get("retry-after");
    const error = new Error(`quote_http_${response.status}`) as Error & { retryAfter?: string };
    error.retryAfter = retry ?? undefined;
    throw error;
  }
  return response.json();
}

function asPositive(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error("invalid_quote");
  }
  return value;
}

async function fetchLive(): Promise<QuotePayload> {
  const fiat = (await fetchJson("https://open.er-api.com/v6/latest/USD")) as {
    base_code?: string;
    rates?: Record<string, number>;
  };
  const crypto = (await fetchJson(
    "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,tether&vs_currencies=ngn",
  )) as Record<string, { ngn?: number }>;
  if (fiat.base_code !== "USD" || !fiat.rates) throw new Error("unexpected_fiat");
  const ngnPerUsd = asPositive(fiat.rates.NGN);
  const gbp = asPositive(fiat.rates.GBP);
  const eur = asPositive(fiat.rates.EUR);
  return {
    fetchedAt: new Date().toISOString(),
    source: "open.er-api.com + coingecko",
    indicative: true,
    ratesToNgn: {
      NGN: "1",
      USD: String(ngnPerUsd),
      GBP: String(ngnPerUsd / gbp),
      EUR: String(ngnPerUsd / eur),
      BTC: String(asPositive(crypto.bitcoin?.ngn)),
      ETH: String(asPositive(crypto.ethereum?.ngn)),
      USDT: String(asPositive(crypto.tether?.ngn)),
    },
  };
}

export async function getQuotes(): Promise<QuotePayload> {
  const now = Date.now();
  if (memory && now < memory.expires) return memory.payload;
  if (memory && now < memory.retryAt) return memory.payload;
  try {
    const payload = await fetchLive();
    memory = { payload, expires: now + 5 * 60_000, retryAt: 0 };
    await sql(
      `insert into quotes_cache (id, payload, fetched_at, retry_at)
       values (1, $1::jsonb, now(), null)
       on conflict (id) do update set payload = excluded.payload, fetched_at = now(), retry_at = null`,
      [JSON.stringify(payload)],
    ).catch(() => undefined);
    return payload;
  } catch {
    const cached = await sql<{ payload: QuotePayload }>(
      `select payload from quotes_cache where id = 1`,
    ).catch(() => []);
    const payload =
      cached[0]?.payload ??
      ({
        fetchedAt: new Date().toISOString(),
        source: "sandbox-fallback",
        indicative: true,
        ratesToNgn: FALLBACK,
      } satisfies QuotePayload);
    memory = { payload, expires: now + 30_000, retryAt: now + 60_000 };
    return payload;
  }
}

export function convertMinor(
  amountMinor: bigint,
  from: CurrencyCode,
  to: CurrencyCode,
  ratesToNgn: Record<CurrencyCode, string>,
): bigint {
  if (from === to) return amountMinor;
  const fromRate = Number(ratesToNgn[from]);
  const toRate = Number(ratesToNgn[to]);
  if (!Number.isFinite(fromRate) || !Number.isFinite(toRate) || fromRate <= 0 || toRate <= 0) {
    throw new AppError(503, "quotes_unavailable", "Indicative quotes are unavailable.");
  }
  const fromScale = CURRENCIES[from].scale;
  const toScale = CURRENCIES[to].scale;
  const major = Number(amountMinor) / 10 ** fromScale;
  const ngn = major * fromRate;
  const destMajor = ngn / toRate;
  const destMinor = BigInt(Math.round(destMajor * 10 ** toScale));
  if (destMinor <= 0n) throw new AppError(422, "dust", "That amount is too small to convert.");
  return destMinor;
}
