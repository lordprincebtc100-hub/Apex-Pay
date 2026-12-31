/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import Link from "next/link";
import type { ReactNode } from "react";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/features", label: "Features" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function SiteChrome({ children }: { children: ReactNode }) {
  return (
    <div className="site">
      <header className="site-header">
        <Link href="/" className="logo">
          Apex <span>Pay</span>
        </Link>
        <nav className="site-nav" aria-label="Primary">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
          <Link href="/app" className="nav-cta">
            Open sandbox
          </Link>
        </nav>
      </header>
      {children}
      <footer className="site-footer">
        <div>
          <strong>Apex Pay</strong>
          <p>A Lumina Tech product. Sandbox prototype only.</p>
        </div>
        <nav aria-label="Legal">
          <Link href="/privacy">Privacy notice</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/sandbox">Sandbox disclaimer</Link>
        </nav>
      </footer>
    </div>
  );
}
