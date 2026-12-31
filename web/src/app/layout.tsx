import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Apex Pay · Sandbox",
  description: "Sandbox wallet for test money only. Not an authorised payment service.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
