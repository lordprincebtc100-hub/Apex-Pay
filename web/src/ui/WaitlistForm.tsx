/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

"use client";

import { FormEvent, useState } from "react";

export function WaitlistForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/v1/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not join the waitlist");
      setMessage(payload.message);
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join the waitlist");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="waitlist" onSubmit={onSubmit}>
      <label htmlFor="waitlist-email">Email address</label>
      <div className="waitlist-row">
        <input
          id="waitlist-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
        />
        <button className="primary" type="submit" disabled={busy}>
          Join waitlist
        </button>
      </div>
      <p className="fine">
        We store this email only to contact you about Apex Pay. See the{" "}
        <a href="/privacy">privacy notice</a>.
      </p>
      {message ? <p className="ok">{message}</p> : null}
      {error ? <p className="alert">{error}</p> : null}
    </form>
  );
}
