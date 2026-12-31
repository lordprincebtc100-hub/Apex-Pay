import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Apex Pay · Lumina Tech sandbox",
  description: "Apex Pay is a Lumina Tech sandbox prototype. Test money only, not an authorised payment service.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="banner" role="status">
          Sandbox: test money only, not an authorised payment service.
        </div>
        {children}
      </body>
    </html>
  );
}
