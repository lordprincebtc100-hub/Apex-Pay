/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { SiteChrome } from "@/ui/SiteChrome";

const LIVE = [
  ["Sandbox onboarding", "Choose a handle and display name. No identity documents are collected."],
  ["Wallet balances", "GBP, NGN, USD and EUR balances are computed on the server from journal entries."],
  ["Add test funds", "Mint sandbox value onto your wallet. No bank or card is charged."],
  ["Send and receive", "Move test money between Apex Pay handles with idempotent transfers."],
  ["Activity and statements", "Review the journal for your wallets and download a CSV statement."],
  ["Sandbox FX", "Convert sandbox ledger balances with fixed fictional rates, not quotes. This is not a payout and not a live market."],
];

const OFF = [
  "Loans",
  "Buy now pay later",
  "CBDC wallets",
  "DeFi",
  "Cheque deposits",
  "Gift cards",
  "Live identity verification",
  "Live cards",
  "Nigeria payouts",
  "Cross-border payouts",
];

export default function FeaturesPage() {
  return (
    <SiteChrome>
      <main className="section">
        <p className="eyebrow">Features</p>
        <h1>What you can try in the sandbox</h1>
        <p className="lede">
          These flows run against the prototype ledger. They are for inspection and testing,
          not for holding customer funds.
        </p>
        <div className="cards two">
          {LIVE.map(([title, body]) => (
            <article key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
        <h2>Not available</h2>
        <p className="lede">These need regulated rails or live providers, so they stay switched off.</p>
        <ul className="plain-list">
          {OFF.map((item) => (
            <li key={item}>
              {item}: not available
            </li>
          ))}
        </ul>
      </main>
    </SiteChrome>
  );
}
