"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Globe, GitBranch, AlertTriangle } from "lucide-react";

export default function ScanPage() {
  const router = useRouter();
  const [target, setTarget] = useState("");
  const [mode, setMode] = useState<"AUTO" | "URL_PASSIVE" | "URL_ACTIVE" | "REPO">("AUTO");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const detectedIsRepo =
    target.includes("github.com/") ||
    target.includes("gitlab.com/") ||
    target.includes("bitbucket.org/") ||
    target.trim().endsWith(".git");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target,
          mode: mode === "AUTO" ? undefined : mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to queue scan");
        setResult(data);
      } else {
        setResult(data);
        if (data.scan?.id && data.scan?.status === "COMPLETED") {
          router.push(`/reports/${data.scan.id}`);
        }
      }
    } catch {
      setError("Network error while submitting scan");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-bold text-zinc-50">Start a Security Scan</h1>
      <p className="mt-2 text-sm text-zinc-400">
        Paste a live website URL or a public Git repository URL. Passive URL scans and public repo
        scans start immediately; active exposure checks require ownership verification.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-6 rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
        <div>
          <label htmlFor="target" className="block text-sm font-medium text-zinc-200">
            Target URL or Git Repository
          </label>
          <div className="mt-2 flex items-center gap-2">
            <input
              id="target"
              type="text"
              required
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="https://myapp.vercel.app or https://github.com/user/repo"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          {target.trim().length > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-400">
              {detectedIsRepo ? <GitBranch className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
              Auto-detected: {detectedIsRepo ? "Git Repository (Static Analysis)" : "Live Website URL"}
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-zinc-200">Scan Mode</label>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            {[
              { id: "AUTO", label: "Auto-detect", desc: "Recommended" },
              { id: "URL_PASSIVE", label: "URL Passive", desc: "No verification needed" },
              { id: "URL_ACTIVE", label: "URL Active", desc: "Requires ownership proof" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id as typeof mode)}
                className={`rounded-lg border p-3 text-left text-sm transition ${
                  mode === opt.id
                    ? "border-emerald-500 bg-emerald-500/10 text-zinc-100"
                    : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700"
                }`}
              >
                <div className="font-medium">{opt.label}</div>
                <div className="text-xs text-zinc-500">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          <ShieldCheck className="h-4 w-4" />
          {loading ? "Validating..." : "Run Scan"}
        </button>
      </form>

      {error && (
        <div className="mt-6 flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-medium">{error}</p>
            {Boolean(result?.verificationToken) && (
              <p className="mt-2 text-xs text-zinc-300">
                Verification token:{" "}
                <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-emerald-300">
                  {String(result?.verificationToken)}
                </code>
              </p>
            )}
          </div>
        </div>
      )}

      {!error && result && (
        <pre className="mt-6 overflow-x-auto rounded-lg border border-zinc-800 bg-zinc-900 p-4 text-xs text-emerald-300">
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}
