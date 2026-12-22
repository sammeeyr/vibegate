import { NextRequest, NextResponse } from "next/server";
import { ScanTargetInputSchema } from "@shieldscan/core";
import { prisma } from "@/lib/db";
import { validateAndPinTarget } from "@/lib/ssrf";
import { evaluateQuota, extractClientIp, hashIp } from "@/lib/quota";
import { generateVerificationToken } from "@/lib/verification";
import { calculateRiskScore } from "@/lib/report";
import { SafeHttpClient } from "../../../../worker/src/safe-http";
import {
  runActiveExposureChecks,
  runPassiveChecks,
} from "../../../../worker/src/checks/url-checks";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ScanTargetInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid scan input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const validated = await validateAndPinTarget(parsed.data.target);
    const mode =
      parsed.data.mode ?? (validated.isRepo ? "REPO" : "URL_PASSIVE");

    if (validated.isRepo && mode !== "REPO") {
      return NextResponse.json(
        { error: "Git repositories only support REPO scan mode" },
        { status: 400 }
      );
    }

    // Phase 2: demo/session user fallback until full auth UI is wired
    const userId = req.headers.get("x-user-id") ?? "demo-user";
    await prisma.user.upsert({
      where: { id: userId },
      update: {},
      create: {
        id: userId,
        email: `${userId}@local.shieldscan`,
        emailVerified: new Date(),
      },
    });

    const ipHash = hashIp(extractClientIp(req.headers));
    const [ipUsage, userCompletedScans, activeSub, existingTarget] =
      await Promise.all([
        prisma.ipUsage.findUnique({ where: { ipHash } }),
        prisma.scan.count({
          where: { userId, status: "COMPLETED", counted: true },
        }),
        prisma.subscription.findFirst({
          where: {
            userId,
            status: { in: ["ACTIVE", "GRACE"] },
            currentPeriodEnd: { gt: new Date() },
          },
        }),
        prisma.target.findUnique({
          where: {
            userId_targetHash: { userId, targetHash: validated.targetHash },
          },
        }),
      ]);

    const target =
      existingTarget ??
      (await prisma.target.create({
        data: {
          userId,
          normalizedUrl: validated.normalizedUrl,
          targetHash: validated.targetHash,
          isRepo: validated.isRepo,
          verificationToken: generateVerificationToken(),
        },
      }));

    if (mode === "URL_ACTIVE" && !target.isVerified) {
      return NextResponse.json(
        {
          error: "Ownership verification required before active exposure checks",
          code: "VERIFICATION_REQUIRED",
          targetId: target.id,
          verificationToken: target.verificationToken,
        },
        { status: 403 }
      );
    }

    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const cachedScan = await prisma.scan.findFirst({
      where: {
        userId,
        targetId: target.id,
        mode,
        status: "COMPLETED",
        completedAt: { gte: twentyFourHoursAgo },
      },
      orderBy: { completedAt: "desc" },
    });

    const quota = evaluateQuota({
      userCompletedScans,
      ipScanCount: ipUsage?.scanCount ?? 0,
      hasActiveSubscription: Boolean(activeSub),
      monthlyPaidScans: 0,
      hasRecentCachedScan: Boolean(cachedScan),
    });

    if (!quota.allowed) {
      return NextResponse.json(
        {
          error:
            quota.reason === "PAYWALL"
              ? "Free test limit reached (3/3). Upgrade to continue."
              : "Monthly fair-use cap reached.",
          code: quota.reason,
        },
        { status: 402 }
      );
    }

    if (cachedScan) {
      return NextResponse.json({
        scan: cachedScan,
        cached: true,
        tier: quota.tier,
      });
    }

    const scan = await prisma.scan.create({
      data: {
        userId,
        targetId: target.id,
        mode,
        status: "RUNNING",
        reportTier: quota.tier,
        startedAt: new Date(),
      },
    });

    // Run URL checks inline so dev/preview immediately produces a report
    if (mode === "URL_PASSIVE" || mode === "URL_ACTIVE") {
      const client = new SafeHttpClient({ maxRequests: 60, minIntervalMs: 250 });
      const passive = await runPassiveChecks(client, validated.normalizedUrl);
      const active =
        mode === "URL_ACTIVE"
          ? await runActiveExposureChecks(client, validated.normalizedUrl)
          : [];
      const allFindings = [...passive, ...active];
      const riskScore = calculateRiskScore(allFindings);

      if (allFindings.length > 0) {
        await prisma.finding.createMany({
          data: allFindings.map((f) => ({
            scanId: scan.id,
            checkId: f.checkId,
            title: f.title,
            severity: f.severity,
            confidence: f.confidence,
            category: f.category,
            location: f.location,
            redactedEvidence: f.redactedEvidence,
          })),
        });
      }

      const completedScan = await prisma.scan.update({
        where: { id: scan.id },
        data: {
          status: "COMPLETED",
          riskScore,
          counted: true,
          completedAt: new Date(),
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      });

      await prisma.ipUsage.upsert({
        where: { ipHash },
        update: { scanCount: { increment: 1 }, lastScanAt: new Date() },
        create: { ipHash, scanCount: 1, lastScanAt: new Date() },
      });

      await prisma.auditLog.create({
        data: {
          userId,
          action: "SCAN_COMPLETED",
          target: validated.normalizedUrl,
          ipHash,
          metadata: {
            mode,
            tier: quota.tier,
            testNumber: quota.testNumber,
            findingsCount: allFindings.length,
            riskScore,
          },
        },
      });

      return NextResponse.json(
        {
          scan: completedScan,
          cached: false,
          tier: quota.tier,
          testNumber: quota.testNumber,
        },
        { status: 201 }
      );
    }

    await prisma.auditLog.create({
      data: {
        userId,
        action: "SCAN_QUEUED",
        target: validated.normalizedUrl,
        ipHash,
        metadata: { mode, tier: quota.tier, testNumber: quota.testNumber },
      },
    });

    return NextResponse.json(
      { scan, cached: false, tier: quota.tier, testNumber: quota.testNumber },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Scan request failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
