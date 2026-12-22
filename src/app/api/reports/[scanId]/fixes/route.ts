import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generatePhasedFixPlan, type AiCodingTool } from "@/lib/fix-prompts";

const ALLOWED_TOOLS = new Set<AiCodingTool>([
  "Antigravity",
  "Cursor",
  "Claude Code",
  "Lovable",
  "Bolt",
]);

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ scanId: string }> }
) {
  const { scanId } = await context.params;
  const toolParam = (req.nextUrl.searchParams.get("tool") ?? "Antigravity") as AiCodingTool;
  const tool: AiCodingTool = ALLOWED_TOOLS.has(toolParam) ? toolParam : "Antigravity";

  const scan = await prisma.scan.findUnique({ where: { id: scanId } });
  if (!scan) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }

  if (scan.reportTier === "SUMMARY") {
    return NextResponse.json(
      { error: "Fix prompts are locked on summary reports. Upgrade for full access." },
      { status: 403 }
    );
  }

  const findings = await prisma.finding.findMany({
    where: { scanId: scan.id },
    orderBy: { createdAt: "asc" },
  });

  const phases = generatePhasedFixPlan(findings, tool);
  return NextResponse.json({ scanId: scan.id, tool, phases });
}
