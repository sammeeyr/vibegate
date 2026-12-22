import crypto from "node:crypto";
import dns from "node:dns/promises";

export function generateVerificationToken(): string {
  return `shieldscan-verify=${crypto.randomBytes(16).toString("hex")}`;
}

export async function verifyDnsTxt(hostname: string, token: string): Promise<boolean> {
  try {
    const records = await dns.resolveTxt(hostname);
    return records.some((chunks) => chunks.join("").includes(token));
  } catch {
    return false;
  }
}

export async function verifyWellKnownFile(normalizedUrl: string, token: string): Promise<boolean> {
  try {
    const target = new URL("/.well-known/shieldscan-verify.txt", normalizedUrl);
    const res = await fetch(target.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "ShieldScan-Verifier/1.0 (+https://shieldscan.app)" },
    });
    if (!res.ok) return false;
    const text = await res.text();
    return text.includes(token);
  } catch {
    return false;
  }
}

export async function verifyMetaTag(normalizedUrl: string, token: string): Promise<boolean> {
  try {
    const res = await fetch(normalizedUrl, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "ShieldScan-Verifier/1.0 (+https://shieldscan.app)" },
    });
    if (!res.ok) return false;
    const html = await res.text();
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(
      `<meta[^>]+name=["']shieldscan-verification["'][^>]+content=["']${escaped}["']`,
      "i"
    );
    return regex.test(html);
  } catch {
    return false;
  }
}
