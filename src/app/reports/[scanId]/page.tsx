"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Download, Printer, ShieldAlert } from "lucide-react";

type Severity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";

interface ReportData {
  tier: "FULL" | "SUMMARY";
  riskScore: number;
  countsBySeverity: Record<Severity, number>;
  categories?: string[];
  hiddenFindingsCount?: number;
  findings?: Array<{
    id: string;
    checkId: string;
    title: string;
    severity: Severity;
    confidence: string;
    category: string;
    location: string;
    redactedEvidence: string;
  }>;
  disclaimer: string;
}

export default function ReportPage() {
  const params = useParams<{ scanId: string }>();
  const [report, setReport] = useState<ReportData | null>(null);
  const [view, setView] = useState<"SIMPLE" | "TECHNICAL">("SIMPLE");
  const [severityFilter, setSeverityFilter] = useState<"ALL" | Severity>("ALL");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/reports/${params.scanId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Report not found"))))
      .then(setReport)
      .catch((e) => setError(e.message));
  }, [params.scanId]);

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-amber-300">
        <p>{error}</p>
      </div>
    );
  }

  if (!report) {
    return <div className="mx-auto max-w-4xl px-4 py-12 text-zinc-400">Loading report...</div>;
  }

  const filteredFindings = (report.findings ?? []).filter(
    (f) => severityFilter === "ALL" || f.severity === severityFilter
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-50">Security Report</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Risk Score:{" "}
            <span className="font-semibold text-emerald-400">{report.riskScore}/100</span>
          </p>
        </div>

        {report.tier === "FULL" && (
          <div className="flex items-center gap-3 print:hidden">
            <div className="flex rounded-lg border border-zinc-800 bg-zinc-900 p-1 text-xs">
              <button
                type="button"
                onClick={() => setView("SIMPLE")}
                className={`rounded px-3 py-1 ${view === "SIMPLE" ? "bg-emerald-500 text-zinc-950 font-medium" : "text-zinc-400"}`}
              >
                Simple
              </button>
              <button
                type="button"
                onClick={() => setView("TECHNICAL")}
                className={`rounded px-3 py-1 ${view === "TECHNICAL" ? "bg-emerald-500 text-zinc-950 font-medium" : "text-zinc-400"}`}
              >
                Technical
              </button>
            </div>
            <a
              href={`/api/reports/${params.scanId}?format=md`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              <Download className="h-3.5 w-3.5" />
              .md
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
            >
              <Printer className="h-3.5 w-3.5" />
              PDF
            </button>
          </div>
        )}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"] as Severity[]).map((sev) => (
          <button
            key={sev}
            type="button"
            onClick={() => setSeverityFilter(severityFilter === sev ? "ALL" : sev)}
            className={`rounded-lg border p-3 text-left ${
              severityFilter === sev
                ? "border-emerald-500 bg-emerald-500/10"
                : "border-zinc-800 bg-zinc-900/50"
            }`}
          >
            <div className="text-xs text-zinc-400">{sev}</div>
            <div className="mt-1 text-xl font-bold text-zinc-100">
              {report.countsBySeverity[sev]}
            </div>
          </button>
        ))}
      </div>

      {report.tier === "SUMMARY" ? (
        <div className="mt-8 rounded-xl border border-amber-500/30 bg-amber-500/10 p-6">
          <div className="flex items-center gap-2 font-semibold text-amber-200">
            <ShieldAlert className="h-5 w-5" />
            Summary Report ({report.hiddenFindingsCount} findings hidden)
          </div>
          <p className="mt-2 text-sm text-zinc-300">
            Categories detected: {(report.categories ?? []).join(", ") || "None"}. Upgrade to
            unlock full evidence, attacker impact, and copy-paste fix prompts.
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {filteredFindings.map((f) => (
            <div key={f.id} className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-zinc-100">
                  [{f.severity}] {f.title}
                </span>
                <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                  {f.checkId} · {f.confidence}
                </span>
              </div>
              {view === "TECHNICAL" && (
                <div className="mt-3 space-y-1 text-xs text-zinc-400">
                  <div>Location: <code>{f.location}</code></div>
                  <div>Evidence: <code>{f.redactedEvidence}</code></div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="mt-10 border-t border-zinc-800 pt-4 text-xs text-zinc-500">
        {report.disclaimer}
      </p>
    </div>
  );
}
