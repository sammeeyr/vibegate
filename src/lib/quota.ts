import crypto from "node:crypto";
import type { ReportTier } from "@shieldscan/core";

export type QuotaDecision =
  | { allowed: true; tier: ReportTier; cached: boolean; testNumber: number }
  | { allowed: false; reason: "PAYWALL" | "FAIR_USE_CAP"; testNumber: number };

export interface QuotaInput {
  userCompletedScans: number;
  ipScanCount: number;
  hasActiveSubscription: boolean;
  monthlyPaidScans: number;
  paidMonthlyCap?: number;
  hasRecentCachedScan: boolean;
}

export function hashIp(ip: string, salt = process.env.AUTH_SECRET ?? "shieldscan-dev-salt"): string {
  return crypto.createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

/**
 * Extracts client IP safely. Prefers platform-verified headers (e.g. x-real-ip)
 * and only uses the rightmost untrusted hop if needed, never blindly trusting
 * client-spoofed X-Forwarded-For prefixes.
 */
export function extractClientIp(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }

  return "127.0.0.1";
}

export function evaluateQuota(input: QuotaInput): QuotaDecision {
  if (input.hasRecentCachedScan) {
    return {
      allowed: true,
      tier: input.hasActiveSubscription || input.userCompletedScans === 0 ? "FULL" : "SUMMARY",
      cached: true,
      testNumber: Math.max(1, Math.max(input.userCompletedScans, input.ipScanCount)),
    };
  }

  if (input.hasActiveSubscription) {
    const cap = input.paidMonthlyCap ?? 60;
    if (input.monthlyPaidScans >= cap) {
      return {
        allowed: false,
        reason: "FAIR_USE_CAP",
        testNumber: input.monthlyPaidScans + 1,
      };
    }
    return {
      allowed: true,
      tier: "FULL",
      cached: false,
      testNumber: input.monthlyPaidScans + 1,
    };
  }

  const effectiveUsed = Math.max(input.userCompletedScans, input.ipScanCount);
  const nextTestNumber = effectiveUsed + 1;

  if (effectiveUsed === 0) {
    return { allowed: true, tier: "FULL", cached: false, testNumber: 1 };
  }

  if (effectiveUsed === 1 || effectiveUsed === 2) {
    return { allowed: true, tier: "SUMMARY", cached: false, testNumber: nextTestNumber };
  }

  return { allowed: false, reason: "PAYWALL", testNumber: nextTestNumber };
}
