import { describe, expect, it } from "vitest";
import { buildFindingFixPrompt, generatePhasedFixPlan } from "./fix-prompts";
import type { ReportFindingInput } from "./report";

const FINDINGS: ReportFindingInput[] = [
  {
    id: "f1",
    checkId: "EXP-09",
    title: "Exposed Stripe key in JS",
    severity: "CRITICAL",
    confidence: "LIKELY",
    category: "Exposed Secrets",
    location: "https://example.com/app.js",
    redactedEvidence: "sk_l***[sha256:abcd1234]",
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

describe("Phase 5: Phased fix-prompt generator", () => {
  it("puts secret rotation first for secret findings", () => {
    const prompt = buildFindingFixPrompt(FINDINGS[0], "Cursor");
    expect(prompt).toContain("[Cursor Fix Prompt — EXP-09]");
    expect(prompt).toContain("1. FIRST: Rotate/revoke the exposed key or secret immediately");
    expect(prompt).toContain("How to verify:");
  });

  it("groups findings into 5 phases with combined prompts and retest checklists", () => {
    const phases = generatePhasedFixPlan(FINDINGS, "Antigravity");
    expect(phases).toHaveLength(5);
    expect(phases[0].phaseNumber).toBe(1);
    expect(phases[0].findings).toHaveLength(1);
    expect(phases[2].phaseNumber).toBe(3);
    expect(phases[2].findings).toHaveLength(1);
    expect(phases[0].combinedPrompt).toContain("[Antigravity Combined Prompt — Phase 1: Contain now]");
  });
});
