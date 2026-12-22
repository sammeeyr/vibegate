import { describe, expect, it } from "vitest";
import {
  buildReportPayload,
  calculateRiskScore,
  renderReportMarkdown,
  validateAiExplanations,
  type ReportFindingInput,
} from "./report";

const SAMPLE_FINDINGS: ReportFindingInput[] = [
  {
    id: "f1",
    checkId: "EXP-01",
    title: "Exposed .env file",
    severity: "CRITICAL",
    confidence: "CONFIRMED",
    category: "Exposed Secrets",
    location: "https://example.com/.env",
    redactedEvidence: "HTTP 200 OK at /.env",
  },
  {
    id: "f2",
    checkId: "HDR-01",
    title: "Missing security headers",
    severity: "MEDIUM",
    confidence: "CONFIRMED",
    category: "Security Headers",
    location: "https://example.com/",
    redactedEvidence: "Missing: content-security-policy",
  },
];

describe("Phase 4: Report generation & tiering", () => {
  it("calculates capped risk score", () => {
    expect(calculateRiskScore(SAMPLE_FINDINGS)).toBe(32);
    expect(
      calculateRiskScore([
        { severity: "CRITICAL" },
        { severity: "CRITICAL" },
        { severity: "CRITICAL" },
        { severity: "CRITICAL" },
        { severity: "CRITICAL" },
      ])
    ).toBe(100);
  });

  it("never leaks detailed fields in SUMMARY tier", () => {
    const summary = buildReportPayload("SUMMARY", SAMPLE_FINDINGS);
    const json = JSON.stringify(summary);
    expect(summary.tier).toBe("SUMMARY");
    expect(json).not.toContain("https://example.com/.env");
    expect(json).not.toContain("HTTP 200 OK");
    expect(summary).not.toHaveProperty("findings");
  });

  it("rejects AI explanations referencing unknown finding IDs", () => {
    const known = new Set(["f1", "f2"]);
    expect(() =>
      validateAiExplanations(
        [
          {
            findingId: "f999",
            plainEnglishSummary: "Invented",
            attackerImpact: "None",
            fixSummary: "None",
          },
        ],
        known
      )
    ).toThrow(/unknown finding ID/i);
  });

  it("renders markdown export for FULL reports", () => {
    const full = buildReportPayload("FULL", SAMPLE_FINDINGS);
    if (full.tier !== "FULL") throw new Error("Expected FULL");
    const md = renderReportMarkdown(full, "https://example.com");
    expect(md).toContain("# ShieldScan Security Report");
    expect(md).toContain("EXP-01: Exposed .env file");
  });
});
