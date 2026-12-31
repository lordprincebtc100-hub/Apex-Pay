/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import Link from "next/link";
import { SiteChrome } from "@/ui/SiteChrome";
import { WaitlistPanel } from "@/ui/WaitlistPanel";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <SiteChrome>
      <main>
        <section className="hero">
          <p className="eyebrow">Lumina Tech · sandbox prototype</p>
          <h1>A clear wallet for test money, built to be inspected.</h1>
          <p className="lede">
            Apex Pay is a sandbox payments prototype. You can open a wallet, add test funds,
            send value between handles, and export a statement. No real money moves.
          </p>
          <div className="hero-actions">
            <Link href="/app" className="primary link-btn">
              Open the sandbox wallet
            </Link>
            <Link href="/features" className="ghost link-btn">
              See what works today
            </Link>
          </div>
        </section>

        <section className="section">
          <h2>What this prototype is for</h2>
          <div className="cards three">
            <article>
              <h3>Server-side ledger</h3>
              <p>Balances are derived from an append-only double-entry journal in integer minor units.</p>
            </article>
            <article>
              <h3>Two clients, one API</h3>
              <p>The website and Android app call the same versioned sandbox API.</p>
            </article>
            <article>
              <h3>Honest limits</h3>
              <p>Loans, cards, live KYC and other regulated rails stay labelled not available.</p>
            </article>
          </div>
        </section>

        <section className="section split">
          <div>
            <h2>Ask to hear when the sandbox opens more widely</h2>
            <p className="lede">
              Leave an email if you want a note about this prototype. This is not an account
              application and it does not start identity checks.
            </p>
          </div>
          <WaitlistPanel />
        </section>
      </main>
    </SiteChrome>
  );
}
