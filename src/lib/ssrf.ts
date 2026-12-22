import dns from "node:dns/promises";
import net from "node:net";
import crypto from "node:crypto";

const DENYLISTED_SUFFIXES = [".gov", ".gov.uk", ".gov.ng", ".mil"];
const DENYLISTED_HOSTS = new Set([
  "localhost",
  "metadata.google.internal",
  "169.254.169.254",
  "accounts.google.com",
  "login.microsoftonline.com",
]);

export interface ValidatedTarget {
  normalizedUrl: string;
  targetHash: string;
  hostname: string;
  pinnedIp: string;
  isRepo: boolean;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === "::1" || normalized === "::") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // Unique local
    if (normalized.startsWith("fe80:")) return true; // Link-local
    if (normalized.startsWith("::ffff:")) {
      const v4 = normalized.slice(7);
      if (net.isIPv4(v4)) return isPrivateOrReservedIp(v4);
    }
    return false;
  }

  return true;
}

export function isDenylistedDomain(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (DENYLISTED_HOSTS.has(lower)) return true;
  return DENYLISTED_SUFFIXES.some((suffix) => lower.endsWith(suffix));
}

export function detectIsRepo(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  const path = url.pathname.replace(/\/+$/, "");
  if (path.endsWith(".git")) return true;
  if (
    (host === "github.com" || host === "gitlab.com" || host === "bitbucket.org") &&
    path.split("/").filter(Boolean).length >= 2
  ) {
    return true;
  }
  return false;
}

export function normalizeTargetUrl(raw: string): { url: URL; normalizedUrl: string; isRepo: boolean } {
  const trimmed = raw.trim();
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const url = new URL(withScheme);

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https URLs are supported");
  }

  url.hash = "";
  url.hostname = url.hostname.toLowerCase();
  if ((url.protocol === "https:" && url.port === "443") || (url.protocol === "http:" && url.port === "80")) {
    url.port = "";
  }

  const isRepo = detectIsRepo(url);
  const cleanPath = url.pathname.replace(/\/+$/, "") || "/";
  url.pathname = cleanPath;

  return {
    url,
    normalizedUrl: url.toString().replace(/\/$/, isRepo ? "" : "/"),
    isRepo,
  };
}

export function hashTarget(normalizedUrl: string): string {
  return crypto.createHash("sha256").update(normalizedUrl).digest("hex");
}

export async function validateAndPinTarget(
  raw: string,
  lookupFn: (hostname: string) => Promise<Array<{ address: string }>> = (h) =>
    dns.lookup(h, { all: true })
): Promise<ValidatedTarget> {
  const { url, normalizedUrl, isRepo } = normalizeTargetUrl(raw);
  const hostname = url.hostname;

  if (isDenylistedDomain(hostname)) {
    throw new Error("Target domain is on the restricted denylist");
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error("Private, local, or reserved IP addresses are not allowed");
    }
    return {
      normalizedUrl,
      targetHash: hashTarget(normalizedUrl),
      hostname,
      pinnedIp: hostname,
      isRepo,
    };
  }

  const records = await lookupFn(hostname);
  if (!records || records.length === 0) {
    throw new Error("Could not resolve target hostname");
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error("Target resolves to a private, local, or reserved IP address");
    }
  }

  return {
    normalizedUrl,
    targetHash: hashTarget(normalizedUrl),
    hostname,
    pinnedIp: records[0].address,
    isRepo,
  };
}
