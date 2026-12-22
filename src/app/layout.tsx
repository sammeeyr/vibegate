import type { Metadata } from "next";
import Link from "next/link";
import { Shield } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ShieldScan by iamSea AI — Security Scanner for Vibe Coders",
  description:
    "Paste a live site URL or Git repository URL. Get plain-English vulnerability reports and copy-paste fix prompts.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
        <header className="border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-center gap-2 font-semibold text-zinc-100">
              <Shield className="h-5 w-5 text-emerald-400" />
              <span>ShieldScan</span>
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-xs text-zinc-400">
                by iamSea AI
              </span>
            </Link>
            <nav className="flex items-center gap-6 text-sm text-zinc-400">
              <Link href="/#how-it-works" className="hover:text-zinc-100">
                How it works
              </Link>
              <Link href="/#pricing" className="hover:text-zinc-100">
                Pricing
              </Link>
              <Link
                href="/scan"
                className="rounded-md bg-emerald-500 px-3.5 py-1.5 font-medium text-zinc-950 hover:bg-emerald-400"
              >
                Start Scan
              </Link>
            </nav>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
