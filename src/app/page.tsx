import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock, ShieldAlert, Terminal } from "lucide-react";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <section className="mx-auto max-w-3xl text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          Automated first-pass security scanner for vibe coders
        </div>
        <h1 className="text-4xl font-bold tracking-tight text-zinc-50 sm:text-5xl">
          Find exposed secrets &amp; security gaps before attackers do.
        </h1>
        <p className="mt-5 text-lg text-zinc-400">
          Paste your live website URL or Git repository URL. ShieldScan checks for exposed{" "}
          <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-sm text-emerald-300">.env</code>{" "}
          files, leaked API keys, missing headers, and insecure AI-generated patterns—then gives you
          phased, copy-paste fix prompts for Cursor, Lovable, Bolt, Claude Code, or Antigravity.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/scan"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            Scan your app free
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/#how-it-works"
            className="rounded-lg border border-zinc-800 px-6 py-3 font-medium text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
          >
            See what we check
          </Link>
        </div>
        <p className="mt-4 text-xs text-zinc-500">
          3 free tests included (Test 1 = full report, Tests 2 &amp; 3 = summary). Automated
          first-pass scanner, not a penetration test.
        </p>
      </section>

      <section id="how-it-works" className="mt-24 grid gap-6 md:grid-cols-3">
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
          <ShieldAlert className="h-6 w-6 text-emerald-400" />
          <h2 className="mt-4 text-lg font-semibold">1. Passive &amp; Verified Checks</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Passive URL scans inspect headers, cookies, TLS, and served JS. Active exposure checks
            require ownership verification via DNS TXT, meta tag, or{" "}
            <code className="text-zinc-300">/.well-known/</code>.
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
          <Lock className="h-6 w-6 text-emerald-400" />
          <h2 className="mt-4 text-lg font-semibold">2. Safe &amp; Redacted</h2>
          <p className="mt-2 text-sm text-zinc-400">
            No exploitation, no brute force, and strict SSRF protection. Discovered secrets are
            stored only as redacted fingerprints—never raw.
          </p>
        </div>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
          <Terminal className="h-6 w-6 text-emerald-400" />
          <h2 className="mt-4 text-lg font-semibold">3. Phased Fix Prompts</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Every finding includes plain-English impact and a copy-paste prompt organized into 5
            phases: Contain, Lock Data, Harden, Prevent, Verify.
          </p>
        </div>
      </section>

      <section id="pricing" className="mt-24 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-8 text-center">
        <h2 className="text-2xl font-bold">Simple Pricing</h2>
        <p className="mt-2 text-zinc-400">
          Start with 3 free tests. Upgrade for unlimited full reports (up to 60 scans/month).
        </p>
        <div className="mt-6 inline-flex items-baseline gap-2">
          <span className="text-4xl font-bold text-zinc-50">$5</span>
          <span className="text-zinc-400">/ month</span>
          <span className="mx-2 text-zinc-600">or</span>
          <span className="text-3xl font-bold text-zinc-50">NGN 5,000</span>
          <span className="text-zinc-400">/ month</span>
        </div>
        <ul className="mx-auto mt-6 flex max-w-md flex-col gap-2 text-left text-sm text-zinc-300">
          <li className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            Full evidence, attacker-impact explanations &amp; PDF export
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            Phased copy-paste fix prompts for your AI coding tool
          </li>
          <li className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            Paystack, Flutterwave, Monnify, PayPal &amp; Bank Transfer
          </li>
        </ul>
      </section>
    </div>
  );
}
