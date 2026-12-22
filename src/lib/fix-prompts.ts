import type { ReportFindingInput } from "./report";

export type AiCodingTool =
  | "Antigravity"
  | "Cursor"
  | "Claude Code"
  | "Lovable"
  | "Bolt";

export interface FixPhaseGroup {
  phaseNumber: 1 | 2 | 3 | 4 | 5;
  title: string;
  findings: Array<{
    findingId: string;
    checkId: string;
    prompt: string;
  }>;
  combinedPrompt: string;
  retestChecklist: string[];
}

const PHASE_TITLES: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: "Phase 1: Contain now",
  2: "Phase 2: Lock data access",
  3: "Phase 3: Harden the app",
  4: "Phase 4: Prevent recurrence",
  5: "Phase 5: Verify and retest",
};

function assignPhase(checkId: string): 1 | 2 | 3 | 4 | 5 {
  if (checkId.startsWith("EXP-01") || checkId.startsWith("EXP-09") || checkId === "REP-S" || checkId === "REP-C") {
    return 1;
  }
  if (checkId.startsWith("SUP-") || checkId === "EXP-02" || checkId === "EXP-03") {
    return 2;
  }
  if (checkId.startsWith("HDR-") || checkId.startsWith("TLS-") || checkId === "REP-A") {
    return 3;
  }
  if (checkId === "REP-D" || checkId.startsWith("EXP-")) {
    return 4;
  }
  return 5;
}

function isSecretFinding(finding: ReportFindingInput): boolean {
  return (
    finding.category === "Exposed Secrets" ||
    finding.checkId === "EXP-01" ||
    finding.checkId === "EXP-09" ||
    finding.checkId === "REP-S"
  );
}

export function buildFindingFixPrompt(
  finding: ReportFindingInput,
  tool: AiCodingTool = "Antigravity"
): string {
  const secretFirst = isSecretFinding(finding)
    ? "1. FIRST: Rotate/revoke the exposed key or secret immediately in your provider dashboard before editing any code.\n"
    : "";

  const stepOffset = isSecretFinding(finding) ? 2 : 1;

  return [
    `[${tool} Fix Prompt — ${finding.checkId}]`,
    `Context: ShieldScan detected "${finding.title}" (${finding.severity}, ${finding.confidence}).`,
    `Exact Location: ${finding.location}`,
    `Evidence (Redacted): ${finding.redactedEvidence}`,
    `Goal: Remediate ${finding.checkId} without breaking existing functionality.`,
    `Step-by-step instructions:`,
    `${secretFirst}${stepOffset}. Inspect ${finding.location} and remove or secure the exposed resource/configuration.`,
    `${stepOffset + 1}. Ensure no raw secrets are committed or exposed in client bundles.`,
    `Constraints: Change nothing else. Do not install new packages without asking. Never print secrets in logs or responses.`,
    `How to verify: Re-run ShieldScan on the target and confirm ${finding.checkId} no longer triggers.`,
  ].join("\n");
}

export function generatePhasedFixPlan(
  findings: ReportFindingInput[],
  tool: AiCodingTool = "Antigravity"
): FixPhaseGroup[] {
  const grouped = new Map<1 | 2 | 3 | 4 | 5, ReportFindingInput[]>([
    [1, []],
    [2, []],
    [3, []],
    [4, []],
    [5, []],
  ]);

  for (const f of findings) {
    grouped.get(assignPhase(f.checkId))?.push(f);
  }

  return ([1, 2, 3, 4, 5] as const).map((phaseNumber) => {
    const items = grouped.get(phaseNumber) ?? [];
    const perFinding = items.map((f) => ({
      findingId: f.id,
      checkId: f.checkId,
      prompt: buildFindingFixPrompt(f, tool),
    }));

    const combinedPrompt =
      perFinding.length > 0
        ? `[${tool} Combined Prompt — ${PHASE_TITLES[phaseNumber]}]\n\n` +
          perFinding.map((p) => p.prompt).join("\n\n---\n\n")
        : `No findings assigned to ${PHASE_TITLES[phaseNumber]}.`;

    return {
      phaseNumber,
      title: PHASE_TITLES[phaseNumber],
      findings: perFinding,
      combinedPrompt,
      retestChecklist:
        items.length > 0
          ? items.map((f) => `Verify ${f.checkId} at ${f.location} is resolved`)
          : ["Run final ShieldScan verification pass"],
    };
  });
}
