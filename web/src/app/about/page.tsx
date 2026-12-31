/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { SiteChrome } from "@/ui/SiteChrome";

export default function AboutPage() {
  return (
    <SiteChrome>
      <main className="section narrow">
        <p className="eyebrow">About</p>
        <h1>Apex Pay is a Lumina Tech product</h1>
        <p className="lede">
          Apex Pay is a sandbox prototype for inspecting wallet, transfer and statement flows.
          It is not an authorised payment service and it does not hold customer funds.
        </p>
        <article className="founder-card">
          <p className="eyebrow">Founder</p>
          <h2>Prince Festus, Founder</h2>
          <p>
            Prince Festus is the founder of Apex Pay. The product is built by Lumina Tech as a
            sandbox system that can be reviewed before any regulated payment work is considered.
          </p>
        </article>
        <h2>How to read this site</h2>
        <p>
          The marketing pages explain the prototype. The sandbox wallet is a working test
          environment. Figures on those screens are ledger balances in test money, not business
          results.
        </p>
      </main>
    </SiteChrome>
  );
}
