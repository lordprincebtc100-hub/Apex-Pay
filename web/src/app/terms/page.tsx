/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { SiteChrome } from "@/ui/SiteChrome";

export default function TermsPage() {
  return (
    <SiteChrome>
      <main className="section narrow legal">
        <p className="eyebrow">Legal · DRAFT</p>
        <h1>Terms of use (DRAFT)</h1>
        <p className="alert">DRAFT — not final terms. For owner review only.</p>
        <p>Last updated 31 December 2026.</p>
        <h2>Sandbox only</h2>
        <p>
          Apex Pay is a prototype. Balances are test money. Nothing on this site is an offer
          to provide payment services, e-money, credit, foreign exchange dealing or custody.
        </p>
        <h2>Acceptable use</h2>
        <p>
          Use fictional or sandbox details only. Do not upload identity documents, card
          numbers or real customer data. Do not attempt to use the prototype to move real
          funds.
        </p>
        <h2>No reliance</h2>
        <p>
          FX uses fixed fictional rates, not quotes. Statements describe test ledger entries.
          Features marked not available are switched off.
        </p>
        <h2>Availability</h2>
        <p>
          The prototype may change, reset or go offline without notice. Access may be limited
          while the owner reviews the private preview.
        </p>
        <h2>Contact</h2>
        <p>
          Waitlist and product notes go through the contact page. Apex Pay is a Lumina Tech
          product founded by Prince Festus.
        </p>
      </main>
    </SiteChrome>
  );
}
