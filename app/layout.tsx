import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { DEMO_CASE_ID } from "@/lib/demo/data";
import { getEnvStatus } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  title: "Digital Case Manager",
  description: "Coordinate several parties toward one agreed solution.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { mode } = getEnvStatus();
  return (
    <html lang="en">
      <body>
        <header className="top">
          <div className="inner">
            <Link href="/" className="brand">Digital Case Manager</Link>
            <span className={`badge ${mode === "demo" ? "warn" : "ok"}`}>{mode === "demo" ? "Demo" : "Live"}</span>
          </div>
        </header>
        <main>{children}</main>
        <nav className="bottom" aria-label="Main">
          <div className="inner">
            <Link href={`/cases/${DEMO_CASE_ID}`}>Case</Link>
            <Link href={`/cases/${DEMO_CASE_ID}/timeline`}>Timeline</Link>
            <Link href="/admin">Admin</Link>
          </div>
        </nav>
      </body>
    </html>
  );
}
