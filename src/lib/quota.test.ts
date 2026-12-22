import { describe, expect, it } from "vitest";
import { evaluateQuota, extractClientIp } from "./quota";

describe("Quota & entitlement logic", () => {
  it("returns FULL for test 1, SUMMARY for tests 2 and 3, and PAYWALL for test 4", () => {
    expect(
      evaluateQuota({
        userCompletedScans: 0,
        ipScanCount: 0,
        hasActiveSubscription: false,
        monthlyPaidScans: 0,
        hasRecentCachedScan: false,
      })
    ).toEqual({ allowed: true, tier: "FULL", cached: false, testNumber: 1 });

    expect(
      evaluateQuota({
        userCompletedScans: 1,
        ipScanCount: 1,
        hasActiveSubscription: false,
        monthlyPaidScans: 0,
        hasRecentCachedScan: false,
      })
    ).toEqual({ allowed: true, tier: "SUMMARY", cached: false, testNumber: 2 });

    expect(
      evaluateQuota({
        userCompletedScans: 2,
        ipScanCount: 2,
        hasActiveSubscription: false,
        monthlyPaidScans: 0,
        hasRecentCachedScan: false,
      })
    ).toEqual({ allowed: true, tier: "SUMMARY", cached: false, testNumber: 3 });

    expect(
      evaluateQuota({
        userCompletedScans: 3,
        ipScanCount: 3,
        hasActiveSubscription: false,
        monthlyPaidScans: 0,
        hasRecentCachedScan: false,
      })
    ).toEqual({ allowed: false, reason: "PAYWALL", testNumber: 4 });
  });

  it("enforces both IP limit (second account on same IP) and user limit (same account on new IP)", () => {
    // Second account (0 scans) on an IP that already used 3 scans -> blocked
    expect(
      evaluateQuota({
        userCompletedScans: 0,
        ipScanCount: 3,
        hasActiveSubscription: false,
        monthlyPaidScans: 0,
        hasRecentCachedScan: false,
      })
    ).toEqual({ allowed: false, reason: "PAYWALL", testNumber: 4 });

    // Same user (3 scans) on a fresh IP (0 scans) -> blocked
    expect(
      evaluateQuota({
        userCompletedScans: 3,
        ipScanCount: 0,
        hasActiveSubscription: false,
        monthlyPaidScans: 0,
        hasRecentCachedScan: false,
      })
    ).toEqual({ allowed: false, reason: "PAYWALL", testNumber: 4 });
  });

  it("allows 24h cached re-scans without counting", () => {
    const res = evaluateQuota({
      userCompletedScans: 3,
      ipScanCount: 3,
      hasActiveSubscription: false,
      monthlyPaidScans: 0,
      hasRecentCachedScan: true,
    });
    expect(res.allowed).toBe(true);
    if (res.allowed) {
      expect(res.cached).toBe(true);
    }
  });

  it("ignores spoofed X-Forwarded-For prefix when x-real-ip is present", () => {
    const headers = new Headers({
      "x-forwarded-for": "1.2.3.4, 5.6.7.8",
      "x-real-ip": "203.0.113.10",
    });
    expect(extractClientIp(headers)).toBe("203.0.113.10");
  });
});
