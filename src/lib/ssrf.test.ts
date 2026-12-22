import { describe, expect, it } from "vitest";
import {
  isDenylistedDomain,
  isPrivateOrReservedIp,
  normalizeTargetUrl,
  validateAndPinTarget,
} from "./ssrf";

describe("SSRF protection & target normalization", () => {
  it("blocks private, loopback, link-local, and cloud metadata IPs", () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("172.16.5.4")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.1")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("93.184.216.34")).toBe(false);
  });

  it("blocks denylisted domains", () => {
    expect(isDenylistedDomain("whitehouse.gov")).toBe(true);
    expect(isDenylistedDomain("localhost")).toBe(true);
    expect(isDenylistedDomain("example.com")).toBe(false);
  });

  it("auto-detects Git repositories vs live URLs", () => {
    const repo = normalizeTargetUrl("https://github.com/vercel/next.js/");
    expect(repo.isRepo).toBe(true);

    const site = normalizeTargetUrl("https://Example.COM:443/#section");
    expect(site.isRepo).toBe(false);
    expect(site.normalizedUrl).toBe("https://example.com/");
  });

  it("pins public DNS resolutions and rejects private DNS resolutions", async () => {
    const ok = await validateAndPinTarget("https://example.com", async () => [
      { address: "93.184.216.34" },
    ]);
    expect(ok.pinnedIp).toBe("93.184.216.34");

    await expect(
      validateAndPinTarget("https://evil.example.com", async () => [
        { address: "127.0.0.1" },
      ])
    ).rejects.toThrow(/private, local, or reserved/i);
  });
});
