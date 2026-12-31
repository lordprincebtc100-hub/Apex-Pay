"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

const BANNER = "Sandbox: test money only, not an authorised payment service.";
const PAGES = ["Overview", "Wallets", "Send", "Receive", "Activity", "Quotes", "Settings"] as const;
type Page = (typeof PAGES)[number];

type Wallet = { currency: string; name: string; symbol: string; amountMinor: string; display: string };
type Activity = { id: string; type: string; description: string; createdAt: string; currency: string; display: string };
type Me = {
  banner: string;
  viewer: { name: string; email: string };
  account: { handle: string; displayName: string; onboarded: boolean };
  wallets: Wallet[];
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(data.message || "Request failed");
  }
  return data as T;
}

function newKey() {
  return crypto.randomUUID();
}

export function WalletApp() {
  const [page, setPage] = useState<Page>("Overview");
  const [me, setMe] = useState<Me | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [quotes, setQuotes] = useState<{ source: string; ratesToNgn: Record<string, string> } | null>(null);
  const [people, setPeople] = useState<{ handle: string; displayName: string; kind: string }[]>([]);
  const [features, setFeatures] = useState<{ id: string; label: string; status: string }[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [pairCode, setPairCode] = useState("");

  async function refresh() {
    const profile = await api<Me>("/api/me");
    setMe(profile);
    if (profile.account.onboarded) {
      const [act, quote, dir, feat] = await Promise.all([
        api<{ activity: Activity[] }>("/api/activity"),
        api<{ source: string; ratesToNgn: Record<string, string> }>("/api/quotes"),
        api<{ people: { handle: string; displayName: string; kind: string }[] }>("/api/directory"),
        api<{ disabled: { id: string; label: string; status: string }[] }>("/api/features"),
      ]);
      setActivity(act.activity);
      setQuotes(quote);
      setPeople(dir.people);
      setFeatures(feat.disabled);
    }
  }

  useEffect(() => {
    refresh().catch((err: Error) => setError(err.message));
  }, []);

  const totalHint = useMemo(() => me?.wallets.find((w) => w.currency === "NGN")?.display ?? "0.00", [me]);

  async function onOnboard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("/api/onboarding", {
        method: "POST",
        body: JSON.stringify({
          displayName: String(form.get("displayName") ?? ""),
          handle: String(form.get("handle") ?? ""),
        }),
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save onboarding");
    } finally {
      setBusy(false);
    }
  }

  async function postMoney(path: string, body: Record<string, string>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(path, {
        method: "POST",
        headers: { "idempotency-key": newKey() },
        body: JSON.stringify(body),
      });
      await refresh();
      setNotice("Sandbox ledger updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="banner" role="status">
        {BANNER}
      </div>
      <div className="mobile-nav tabs">
        {PAGES.map((item) => (
          <button key={item} className={page === item ? "active" : ""} onClick={() => setPage(item)}>
            {item}
          </button>
        ))}
      </div>
      <div className="shell">
        <nav>
          <div className="brand">
            <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
              <rect width="40" height="40" rx="13" fill="#163f34" />
              <path fill="#c5fa76" d="M6 30 18 9h6L12 30zm10 0 9-16 9 16h-7l-2-5-3 5z" />
            </svg>
            Apex <span>Pay</span>
          </div>
          {PAGES.map((item) => (
            <button key={item} className={page === item ? "active" : ""} onClick={() => setPage(item)}>
              {item}
            </button>
          ))}
        </nav>
        <main>
          {error ? <p className="alert">{error}</p> : null}
          {notice ? <p className="alert ok">{notice}</p> : null}
          {!me ? (
            <p>Loading sandbox wallet…</p>
          ) : !me.account.onboarded ? (
            <section className="card">
              <h1>Sandbox onboarding</h1>
              <p className="muted">
                No identity documents are collected. Choose a display name and handle for this test account.
                Signed in as {me.viewer.name || "the current viewer"} (simulated on this preview).
              </p>
              <form className="grid" onSubmit={onOnboard}>
                <label>
                  Display name
                  <input name="displayName" required minLength={2} maxLength={80} defaultValue={me.account.displayName} />
                </label>
                <label>
                  Handle
                  <input name="handle" required minLength={3} maxLength={32} placeholder="director.sandbox" />
                </label>
                <button className="primary" disabled={busy} type="submit">
                  Create sandbox account
                </button>
              </form>
            </section>
          ) : (
            <>
              {page === "Overview" && (
                <section className="grid">
                  <div>
                    <h1>Hello, {me.account.displayName}</h1>
                    <p className="muted">
                      @{me.account.handle} · NGN wallet {totalHint} · balances come from the server ledger
                    </p>
                  </div>
                  <div className="grid cards">
                    {me.wallets.map((wallet) => (
                      <article className="card" key={wallet.currency}>
                        <div className="muted">{wallet.name}</div>
                        <div className="balance">
                          {wallet.symbol}
                          {wallet.display}
                        </div>
                      </article>
                    ))}
                  </div>
                  <FundForm busy={busy} onSubmit={(currency, amount) => postMoney("/api/sandbox/fund", { currency, amount })} />
                </section>
              )}
              {page === "Wallets" && (
                <section className="grid">
                  <h1>Wallets</h1>
                  <FundForm busy={busy} onSubmit={(currency, amount) => postMoney("/api/sandbox/fund", { currency, amount })} />
                  <div className="grid cards">
                    {me.wallets.map((wallet) => (
                      <article className="card" key={wallet.currency}>
                        <div className="muted">{wallet.currency}</div>
                        <div className="balance">{wallet.display}</div>
                      </article>
                    ))}
                  </div>
                </section>
              )}
              {page === "Send" && (
                <section className="card grid">
                  <h1>Send test funds</h1>
                  <p className="muted">Transfers stay inside this sandbox ledger. Try @sandbox.ada or @sandbox.chidi.</p>
                  <form
                    className="grid"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const form = new FormData(event.currentTarget);
                      postMoney("/api/transfers", {
                        toHandle: String(form.get("toHandle") ?? ""),
                        currency: String(form.get("currency") ?? "NGN"),
                        amount: String(form.get("amount") ?? ""),
                        note: String(form.get("note") ?? ""),
                      });
                    }}
                  >
                    <label>
                      Recipient handle
                      <input name="toHandle" required list="handles" />
                      <datalist id="handles">
                        {people.map((person) => (
                          <option key={person.handle} value={person.handle}>
                            {person.displayName}
                          </option>
                        ))}
                      </datalist>
                    </label>
                    <CurrencyAmount />
                    <label>
                      Note
                      <input name="note" maxLength={140} />
                    </label>
                    <button className="primary" disabled={busy} type="submit">
                      Send
                    </button>
                  </form>
                </section>
              )}
              {page === "Receive" && (
                <section className="card grid">
                  <h1>Receive test funds</h1>
                  <p className="muted">
                    Simulated inbound transfer from a sandbox counterparty. No bank or card rail is connected.
                  </p>
                  <form
                    className="grid"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const form = new FormData(event.currentTarget);
                      postMoney("/api/sandbox/receive", {
                        fromHandle: String(form.get("fromHandle") ?? "sandbox.ada"),
                        currency: String(form.get("currency") ?? "NGN"),
                        amount: String(form.get("amount") ?? ""),
                      });
                    }}
                  >
                    <label>
                      From
                      <select name="fromHandle" defaultValue="sandbox.ada">
                        <option value="sandbox.ada">sandbox.ada</option>
                        <option value="sandbox.chidi">sandbox.chidi</option>
                      </select>
                    </label>
                    <CurrencyAmount />
                    <button className="primary" disabled={busy} type="submit">
                      Record sandbox receive
                    </button>
                  </form>
                </section>
              )}
              {page === "Activity" && (
                <section className="card">
                  <h1>Activity</h1>
                  <p>
                    <a href="/api/statements">Download CSV statement</a>
                  </p>
                  <table>
                    <thead>
                      <tr>
                        <th>When</th>
                        <th>Type</th>
                        <th>Amount</th>
                        <th>Detail</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activity.map((row) => (
                        <tr key={`${row.id}-${row.currency}-${row.display}`}>
                          <td>{new Date(row.createdAt).toLocaleString()}</td>
                          <td>
                            <span className="pill">{row.type}</span>
                          </td>
                          <td>
                            {row.display} {row.currency}
                          </td>
                          <td>{row.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}
              {page === "Quotes" && (
                <section className="grid">
                  <h1>Indicative quotes</h1>
                  <p className="muted">Rates are for display and sandbox swaps only. Source: {quotes?.source ?? "loading"}.</p>
                  <div className="grid cards">
                    {quotes
                      ? Object.entries(quotes.ratesToNgn).map(([code, rate]) => (
                          <article className="card" key={code}>
                            <div className="muted">{code} to NGN</div>
                            <div className="balance">{rate}</div>
                          </article>
                        ))
                      : null}
                  </div>
                  <form
                    className="card grid"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const form = new FormData(event.currentTarget);
                      postMoney("/api/swaps", {
                        fromCurrency: String(form.get("fromCurrency") ?? "NGN"),
                        toCurrency: String(form.get("toCurrency") ?? "USD"),
                        amount: String(form.get("amount") ?? ""),
                      });
                    }}
                  >
                    <h2>Sandbox swap</h2>
                    <label>
                      From
                      <select name="fromCurrency" defaultValue="NGN">
                        {me.wallets.map((wallet) => (
                          <option key={wallet.currency}>{wallet.currency}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      To
                      <select name="toCurrency" defaultValue="USD">
                        {me.wallets.map((wallet) => (
                          <option key={wallet.currency}>{wallet.currency}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Amount
                      <input name="amount" required />
                    </label>
                    <button className="secondary" disabled={busy} type="submit">
                      Swap at indicative rate
                    </button>
                  </form>
                </section>
              )}
              {page === "Settings" && (
                <section className="grid">
                  <div className="card">
                    <h1>Settings</h1>
                    <p>Signed in as {me.viewer.name}. Session checks happen on the server.</p>
                    <p className="muted">
                      Security controls here are limited to Grok Bot sign-in, server sessions, and HTTPS. There is no
                      AES-256 vault, MFA product, quantum lock, AML engine, or live KYC.
                    </p>
                    <button
                      className="primary"
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const result = await api<{ code: string }>("/api/devices/pair", { method: "POST", body: "{}" });
                          setPairCode(result.code);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Could not create pairing code");
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Create Android pairing code
                    </button>
                    {pairCode ? <p>Pairing code: <strong>{pairCode}</strong> (expires in 10 minutes)</p> : null}
                  </div>
                  <div className="card disabled-list">
                    <h2>Not available</h2>
                    {features.map((feature) => (
                      <div key={feature.id}>
                        {feature.label}: <span className="pill">{feature.status}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </>
  );
}

function CurrencyAmount() {
  return (
    <div className="row">
      <label>
        Currency
        <select name="currency" defaultValue="NGN">
          {["NGN", "USD", "GBP", "EUR", "BTC", "USDT", "ETH"].map((code) => (
            <option key={code}>{code}</option>
          ))}
        </select>
      </label>
      <label>
        Amount
        <input name="amount" required inputMode="decimal" />
      </label>
    </div>
  );
}

function FundForm({
  busy,
  onSubmit,
}: {
  busy: boolean;
  onSubmit: (currency: string, amount: string) => void;
}) {
  return (
    <form
      className="card grid"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        onSubmit(String(form.get("currency") ?? "NGN"), String(form.get("amount") ?? ""));
      }}
    >
      <h2>Add test funds</h2>
      <p className="muted">Credits the sandbox ledger. No card, bank, or real money is involved.</p>
      <CurrencyAmount />
      <button className="secondary" disabled={busy} type="submit">
        Add test funds
      </button>
    </form>
  );
}
