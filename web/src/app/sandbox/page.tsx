/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { SiteChrome } from "@/ui/SiteChrome";

export default function SandboxDisclaimerPage() {
  return (
    <SiteChrome>
      <main className="section narrow legal">
        <p className="eyebrow">Legal</p>
        <h1>Sandbox disclaimer</h1>
        <p className="lede">
          Sandbox: test money only, not an authorised payment service.
        </p>
        <p>
          Lumina Tech and Apex Pay do not hold an FCA authorisation for this prototype and do
          not have a regulated payment partner connected to it. No route in sandbox mode can
          reach a live payment, card or KYC provider.
        </p>
        <ul>
          <li>No real money is collected, held or paid out.</li>
          <li>No real customer funds are stored.</li>
          <li>No real card data is stored.</li>
          <li>No live identity verification is performed.</li>
          <li>Adding funds mints sandbox ledger value only.</li>
          <li>Nigeria payouts and other cross-border payouts are switched off.</li>
        </ul>
        <p>
          Treat every balance, quote and statement as test data for product review.
        </p>
      </main>
    </SiteChrome>
  );
}
