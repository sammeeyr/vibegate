import { z } from "zod";
import type { ReportTier, Severity } from "@shieldscan/core";

export interface ReportFindingInput {
  id: string;
  checkId: string;
  title: string;
  severity: Severity;
  confidence: "CONFIRMED" | "LIKELY" | "POSSIBLE";
  category: string;
  location: string;
  redactedEvidence: string;
}

const SEVERITY_WEIGHTS: Record<Severity, number> = {
  CRITICAL: 25,
  HIGH: 15,
  MEDIUM: 7,
  LOW: 3,
  INFO: 0,
};

export function calculateRiskScore(findings: Array<{ severity: Severity }>): number {
  const total = findings.reduce((sum, f) => sum + SEVERITY_WEIGHTS[f.severity], 0);
  return Math.min(100, total);
}

export const AiExplanationSchema = z.object({
  findingId: z.string().min(1),
  plainEnglishSummary: z.string().min(1),
  attackerImpact: z.string().min(1),
  fixSummary: z.string().min(1),
});

export type AiExplanation = z.infer<typeof AiExplanationSchema>;

/**
 * Validates that the AI layer only explains real scanner findings
 * and never invents unknown finding IDs.
 */
export function validateAiExplanations(
  explanations: unknown,
  knownFindingIds: Set<string>
): AiExplanation[] {
  const parsed = z.array(AiExplanationSchema).parse(explanations);
  for (const item of parsed) {
    if (!knownFindingIds.has(item.findingId)) {
      throw new Error(`AI output referenced unknown finding ID: ${item.findingId}`);
    }
  }
  return parsed;
}

export interface SummaryReportPayload {
  tier: "SUMMARY";
  riskScore: number;
  countsBySeverity: Record<Severity, number>;
  categories: string[];
  hiddenFindingsCount: number;
  disclaimer: string;
}

export interface FullReportPayload {
  tier: "FULL";
  riskScore: number;
  countsBySeverity: Record<Severity, number>;
  findings: ReportFindingInput[];
  disclaimer: string;
}

const DISCLAIMER =
  "ShieldScan is an automated first-pass security scanner. It is not a penetration test, compliance certificate, or guarantee.";

export function buildReportPayload(
  tier: ReportTier,
  findings: ReportFindingInput[]
): SummaryReportPayload | FullReportPayload {
  const countsBySeverity: Record<Severity, number> = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
    LOW: 0,
    INFO: 0,
  };
  for (const f of findings) {
    countsBySeverity[f.severity] += 1;
  }

  const riskScore = calculateRiskScore(findings);

  if (tier === "SUMMARY") {
    const categories = Array.from(new Set(findings.map((f) => f.category)));
    return {
      tier: "SUMMARY",
      riskScore,
      countsBySeverity,
      categories,
      hiddenFindingsCount: findings.length,
      disclaimer: DISCLAIMER,
    };
  }

  return {
    tier: "FULL",
    riskScore,
    countsBySeverity,
    findings,
    disclaimer: DISCLAIMER,
  };
}

export function renderReportMarkdown(report: FullReportPayload, targetUrl: string): string {
  const lines: string[] = [
    `# ShieldScan Security Report`,
    ``,
    `- **Target:** ${targetUrl}`,
    `- **Risk Score:** ${report.riskScore}/100`,
    `- **Critical:** ${report.countsBySeverity.CRITICAL} | **High:** ${report.countsBySeverity.HIGH} | **Medium:** ${report.countsBySeverity.MEDIUM} | **Low:** ${report.countsBySeverity.LOW}`,
    ``,
    `> ${report.disclaimer}`,
    ``,
    `## Findings`,
    ``,
  ];

  for (const f of report.findings) {
    lines.push(`### [${f.severity}] ${f.checkId}: ${f.title}`);
    lines.push(`- **Confidence:** ${f.confidence}`);
    lines.push(`- **Category:** ${f.category}`);
    lines.push(`- **Location:** \`${f.location}\``);
    lines.push(`- **Evidence (Redacted):** \`${f.redactedEvidence}\``);
    lines.push(``);
  }

  return lines.join("\n");
}
