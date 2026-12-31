/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { SiteChrome } from "@/ui/SiteChrome";
import { WaitlistForm } from "@/ui/WaitlistForm";

export default function ContactPage() {
  return (
    <SiteChrome>
      <main className="section narrow">
        <p className="eyebrow">Contact</p>
        <h1>Join the waitlist</h1>
        <p className="lede">
          There is no public support desk yet. If you want a note about this sandbox prototype,
          leave an email. We will not use it to open a payment account or run identity checks.
        </p>
        <WaitlistForm />
      </main>
    </SiteChrome>
  );
}
