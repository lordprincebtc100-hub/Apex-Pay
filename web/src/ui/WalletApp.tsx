/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type Wallet = { currency: string; balance_minor: number };
type Tx = {
  id: string;
  kind: string;
  memo: string;
  amount_minor: number;
  currency: string;
  created_at: string;
};
type Me = {
  user: { id: string; handle: string; display_name: string; onboarded: boolean };
  wallets: Wallet[];
  csrf: string | null;
  kyc: { status: string; live_kyc: boolean };
};

const TABS = ["Home", "Send", "Add funds", "Exchange", "Activity", "More"] as const;

function money(minor: number, currency: string) {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  const whole = Math.trunc(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${sign}${currency} ${whole}.${frac}`;
}

function toMinor(major: string): number {
  const trimmed = major.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) throw new Error("Enter an amount with up to two decimals");
  const [whole, frac = ""] = trimmed.split(".");
  return Number(whole) * 100 + Number((frac + "00").slice(0, 2));
}

function key() {
  return crypto.randomUUID();
}

export function WalletApp() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Home");
  const [me, setMe] = useState<Me | null>(null);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [disabled, setDisabled] = useState<{ id: string; label: string; reason: string }[]>([]);

  async function api(path: string, init?: RequestInit) {
    const headers = new Headers(init?.headers);
    if (init?.body && !headers.has("content-type")) headers.set("content-type", "application/json");
    if (me?.csrf) headers.set("x-csrf-token", me.csrf);
    const response = await fetch(path, { ...init, headers, credentials: "include" });
    const type = response.headers.get("content-type") ?? "";
    const payload = type.includes("json") ? await response.json() : await response.text();
    if (!response.ok) {
      throw new Error(typeof payload === "object" && payload && "error" in payload ? String(payload.error) : "Request failed");
    }
    return payload;
  }

  async function refresh() {
    const profile = (await api("/api/v1/me")) as Me;
    setMe(profile);
    const history = (await api("/api/v1/transactions")) as { transactions: Tx[] };
    setTxs(history.transactions);
    const features = (await api("/api/v1/features")) as { disabled: typeof disabled };
    setDisabled(features.disabled);
  }

  useEffect(() => {
    refresh().catch((err: Error) => setError(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const gbp = useMemo(
    () => me?.wallets.find((wallet) => wallet.currency === "GBP")?.balance_minor ?? 0,
    [me],
  );

  async function onOnboard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    try {
      await api("/api/v1/onboarding", {
        method: "POST",
        body: JSON.stringify({
          handle: data.get("handle"),
          display_name: data.get("display_name"),
        }),
      });
      setNotice("Sandbox profile saved. No identity documents were collected.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Onboarding failed");
    }
  }

  async function onFund(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amount_minor = toMinor(String(data.get("amount") ?? ""));
    setError("");
    try {
      await api("/api/v1/sandbox/fund", {
        method: "POST",
        body: JSON.stringify({
          currency: data.get("currency"),
          amount_minor,
          idempotency_key: key(),
        }),
      });
      setNotice("Test funds added on the sandbox ledger.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Funding failed");
    }
  }

  async function onSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amount_minor = toMinor(String(data.get("amount") ?? ""));
    setError("");
    try {
      await api("/api/v1/transfers", {
        method: "POST",
        body: JSON.stringify({
          to_handle: data.get("to_handle"),
          currency: data.get("currency"),
          amount_minor,
          idempotency_key: key(),
        }),
      });
      setNotice("Sandbox transfer posted.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transfer failed");
    }
  }

  async function onSwap(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amount_minor = toMinor(String(data.get("amount") ?? ""));
    setError("");
    try {
      const quote = (await api(
        `/api/v1/quotes?from=${data.get("from")}&to=${data.get("to")}&amount_minor=${amount_minor}`,
      )) as { quote: { receive_minor: number; to: string } };
      await api("/api/v1/swaps", {
        method: "POST",
        body: JSON.stringify({
          from: data.get("from"),
          to: data.get("to"),
          amount_minor,
          idempotency_key: key(),
        }),
      });
      setNotice(`Indicative sandbox swap quoted ${money(quote.quote.receive_minor, quote.quote.to)}.`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Swap failed");
    }
  }

  if (!me) {
    return (
      <main className="shell">
        <p>Loading sandbox wallet…</p>
        {error ? <p className="alert">{error}</p> : null}
      </main>
    );
  }

  return (
    <main className="shell">
      <header className="app">
        <div>
          <div className="brand">
            <a href="/" style={{ color: "inherit", textDecoration: "none" }}>Apex <span>Pay</span></a>
          </div>
          <div className="muted">
            {me.user.display_name} · @{me.user.handle} · KYC {me.kyc.status}
          </div>
        </div>
        <div className="muted">Local preview uses a simulated viewer, not a live Grok Bot session.</div>
      </header>

      {!me.user.onboarded ? (
        <form className="card" onSubmit={onOnboard}>
          <h2>Sandbox onboarding</h2>
          <p className="muted">Choose a handle. Do not enter real identity documents or card numbers.</p>
          <label htmlFor="display_name">Display name</label>
          <input id="display_name" name="display_name" defaultValue={me.user.display_name} required />
          <label htmlFor="handle">Handle</label>
          <input id="handle" name="handle" placeholder="yourname" required />
          <p>
            <button className="primary" type="submit">
              Save profile
            </button>
          </p>
        </form>
      ) : null}

      <nav className="nav">
        {TABS.map((item) => (
          <button
            key={item}
            className="ghost"
            aria-current={tab === item ? "page" : undefined}
            onClick={() => setTab(item)}
            type="button"
          >
            {item}
          </button>
        ))}
      </nav>

      {error ? <p className="alert">{error}</p> : null}
      {notice ? <p className="ok">{notice}</p> : null}

      {tab === "Home" ? (
        <section>
          <div className="grid">
            {me.wallets.map((wallet) => (
              <article className="card" key={wallet.currency}>
                <div className="muted">{wallet.currency} wallet</div>
                <strong>{money(wallet.balance_minor, wallet.currency)}</strong>
              </article>
            ))}
          </div>
          <p className="muted">GBP available: {money(gbp, "GBP")}. Balances come from the server ledger.</p>
        </section>
      ) : null}

      {tab === "Send" ? (
        <form className="card" onSubmit={onSend}>
          <h2>Send test money</h2>
          <p className="muted">Try handles <code>alice</code> or <code>bob</code>.</p>
          <label htmlFor="to_handle">Recipient handle</label>
          <input id="to_handle" name="to_handle" required />
          <label htmlFor="send_currency">Currency</label>
          <select id="send_currency" name="currency" defaultValue="GBP">
            {me.wallets.map((wallet) => (
              <option key={wallet.currency}>{wallet.currency}</option>
            ))}
          </select>
          <label htmlFor="send_amount">Amount</label>
          <input id="send_amount" name="amount" inputMode="decimal" required />
          <p>
            <button className="primary" type="submit">
              Send money
            </button>
          </p>
        </form>
      ) : null}

      {tab === "Add funds" ? (
        <form className="card" onSubmit={onFund}>
          <h2>Add sandbox funds</h2>
          <p className="muted">This mints test money on the ledger. No bank or card is charged.</p>
          <label htmlFor="fund_currency">Currency</label>
          <select id="fund_currency" name="currency" defaultValue="GBP">
            {me.wallets.map((wallet) => (
              <option key={wallet.currency}>{wallet.currency}</option>
            ))}
          </select>
          <label htmlFor="fund_amount">Amount</label>
          <input id="fund_amount" name="amount" inputMode="decimal" required />
          <p>
            <button className="primary" type="submit">
              Add test funds
            </button>
          </p>
        </form>
      ) : null}

      {tab === "Exchange" ? (
        <form className="card" onSubmit={onSwap}>
          <h2>Indicative FX</h2>
          <p className="muted">Quotes are a fixed sandbox table, not a live market.</p>
          <label htmlFor="from">From</label>
          <select id="from" name="from" defaultValue="GBP">
            {me.wallets.map((wallet) => (
              <option key={wallet.currency}>{wallet.currency}</option>
            ))}
          </select>
          <label htmlFor="to">To</label>
          <select id="to" name="to" defaultValue="NGN">
            {me.wallets.map((wallet) => (
              <option key={wallet.currency}>{wallet.currency}</option>
            ))}
          </select>
          <label htmlFor="fx_amount">Amount</label>
          <input id="fx_amount" name="amount" inputMode="decimal" required />
          <p>
            <button className="primary" type="submit">
              Convert
            </button>
          </p>
        </form>
      ) : null}

      {tab === "Activity" ? (
        <section className="card">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h2>Activity</h2>
            <a href="/api/v1/statements">Download statement</a>
          </div>
          <table>
            <thead>
              <tr>
                <th>When</th>
                <th>Type</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {txs.map((tx) => (
                <tr key={`${tx.id}-${tx.currency}-${tx.amount_minor}`}>
                  <td>{tx.created_at}</td>
                  <td>{tx.kind}</td>
                  <td>{money(tx.amount_minor, tx.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {tab === "More" ? (
        <section className="card">
          <h2>Not available</h2>
          <p className="muted">These need regulated rails or live providers, so they stay off.</p>
          <ul>
            {disabled.map((item) => (
              <li key={item.id} className="disabled">
                {item.label}: {item.reason}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
