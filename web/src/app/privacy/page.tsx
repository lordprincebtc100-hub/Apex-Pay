/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { SiteChrome } from "@/ui/SiteChrome";

export default function PrivacyPage() {
  return (
    <SiteChrome>
      <main className="section narrow legal">
        <p className="eyebrow">Legal · DRAFT</p>
        <h1>Privacy notice (DRAFT)</h1>
        <p className="alert">DRAFT — not a final privacy notice. For owner review only.</p>
        <p>Last updated 31 December 2026. This notice covers the Apex Pay sandbox prototype.</p>
        <h2>Who we are</h2>
        <p>
          The data controller is Lumina Tech (founder Prince Festus). Contact: TODO.
          Apex Pay is a Lumina Tech product. This prototype is not an authorised payment service.
        </p>
        <h2>Cookies</h2>
        <p>Only strictly necessary cookies are used:</p>
        <ul>
          <li><code>apex_session</code>: keeps the signed-in sandbox session. HttpOnly.</li>
          <li><code>apex_csrf</code>: protects state-changing wallet requests.</li>
        </ul>
        <h2>Waitlist emails</h2>
        <p>
          If you join the waitlist, we store the email address you submit and the time of
          signup. We use that email only to contact you about Apex Pay, including whether the
          sandbox or a later release is available to try. We do not sell waitlist emails, we
          do not use them for advertising profiles, and we do not pass them to payment or
          identity providers. You can ask for the email to be deleted.
        </p>
        <h2>Sandbox wallet data</h2>
        <p>
          If you open the sandbox wallet, the server stores a handle, display name, session
          records, and ledger entries for test money. Signed-in website visits use the host
          platform identity so the server can recognise the same viewer again. Android sign-in
          uses a handle and password. Passwords are stored only as bcrypt hashes.
        </p>
        <h2>What we do not collect</h2>
        <p>
          The prototype does not collect identity documents, card numbers, bank credentials or
          live KYC data. Do not enter real financial or identity information.
        </p>
        <h2>Logs</h2>
        <p>
          Operational logs may include request outcomes and internal identifiers. They are not
          meant to contain passwords, session tokens, card numbers or waitlist exports.
        </p>
        <h2>Tracking and analytics</h2>
        <p>
          This prototype does not run advertising, tracking pixels or analytics. If analytics
          are added later, they will stay off until you give consent.
        </p>
        <h2>Retention</h2>
        <p>
          Sandbox data may be reset. Waitlist emails are kept until you ask for deletion or
          the prototype is retired.
        </p>
      </main>
    </SiteChrome>
  );
}
