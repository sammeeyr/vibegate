import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { buildReportPayload, renderReportMarkdown } from "@/lib/report";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ scanId: string }> }
) {
  const { scanId } = await context.params;
  const format = req.nextUrl.searchParams.get("format");

  const scan = await prisma.scan.findUnique({
    where: { id: scanId },
    include: { target: true },
  });

  if (!scan) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }

  // Server-side tier enforcement: SUMMARY never loads evidence/locations
  if (scan.reportTier === "SUMMARY") {
    const severities = await prisma.finding.findMany({
      where: { scanId: scan.id },
      select: { severity: true, category: true },
    });
    const payload = buildReportPayload(
      "SUMMARY",
      severities.map((s, idx) => ({
        id: String(idx),
        checkId: "",
        title: "",
        severity: s.severity,
        confidence: "CONFIRMED",
        category: s.category,
        location: "",
        redactedEvidence: "",
      }))
    );
    return NextResponse.json(payload);
  }

  const findings = await prisma.finding.findMany({
    where: { scanId: scan.id },
    orderBy: { createdAt: "asc" },
  });

  const payload = buildReportPayload("FULL", findings);
  if (format === "md" && payload.tier === "FULL") {
    const md = renderReportMarkdown(payload, scan.target.normalizedUrl);
    return new NextResponse(md, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="shieldscan-${scan.id}.md"`,
      },
    });
  }

  return NextResponse.json(payload);
}
