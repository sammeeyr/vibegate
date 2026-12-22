import type { Confidence, Severity } from "@shieldscan/core";
import { findRedactedSecrets } from "../redact";
import type { SafeHttpClient } from "../safe-http";

export interface RawFinding {
  checkId: string;
  title: string;
  severity: Severity;
  confidence: Confidence;
  category: string;
  location: string;
  redactedEvidence: string;
}

export async function runPassiveChecks(
  client: SafeHttpClient,
  targetUrl: string
): Promise<RawFinding[]> {
  const findings: RawFinding[] = [];
  const res = await client.get(targetUrl);
  if (!res) return findings;

  // TLS-01: HTTPS check
  if (!targetUrl.startsWith("https://")) {
    findings.push({
      checkId: "TLS-01",
      title: "Site served over unencrypted HTTP",
      severity: "HIGH",
      confidence: "CONFIRMED",
      category: "Transport Security",
      location: targetUrl,
      redactedEvidence: `Scheme: http:// (status ${res.status})`,
    });
  } else if (!res.headers.get("strict-transport-security")) {
    findings.push({
      checkId: "TLS-01",
      title: "Missing Strict-Transport-Security (HSTS) header",
      severity: "LOW",
      confidence: "CONFIRMED",
      category: "Transport Security",
      location: targetUrl,
      redactedEvidence: `Header strict-transport-security absent (status ${res.status})`,
    });
  }

  // HDR-01: Security headers
  const requiredHeaders = [
    "content-security-policy",
    "x-frame-options",
    "x-content-type-options",
  ];
  const missingHeaders = requiredHeaders.filter((h) => !res.headers.get(h));
  if (missingHeaders.length > 0) {
    findings.push({
      checkId: "HDR-01",
      title: "Missing recommended security headers",
      severity: "MEDIUM",
      confidence: "CONFIRMED",
      category: "Security Headers",
      location: targetUrl,
      redactedEvidence: `Missing: ${missingHeaders.join(", ")}`,
    });
  }

  // HDR-02: Cookie flags
  const setCookie = res.headers.get("set-cookie");
  if (setCookie && (!/httponly/i.test(setCookie) || !/secure/i.test(setCookie))) {
    findings.push({
      checkId: "HDR-02",
      title: "Session or app cookie missing HttpOnly or Secure flag",
      severity: "MEDIUM",
      confidence: "LIKELY",
      category: "Cookies",
      location: targetUrl,
      redactedEvidence: "Set-Cookie header missing HttpOnly/Secure attribute",
    });
  }

  // HDR-03: CORS wildcard with credentials
  const acao = res.headers.get("access-control-allow-origin");
  const acac = res.headers.get("access-control-allow-credentials");
  if (acao === "*" && acac?.toLowerCase() === "true") {
    findings.push({
      checkId: "HDR-03",
      title: "Insecure CORS configuration (wildcard with credentials)",
      severity: "HIGH",
      confidence: "CONFIRMED",
      category: "CORS",
      location: targetUrl,
      redactedEvidence: "Access-Control-Allow-Origin: * with Allow-Credentials: true",
    });
  }

  const body = await res.text();

  // EXP-04: Public source maps
  if (/\/\/# sourceMappingURL=.*\.map/i.test(body)) {
    findings.push({
      checkId: "EXP-04",
      title: "Public JavaScript source map referenced",
      severity: "MEDIUM",
      confidence: "LIKELY",
      category: "Source Exposure",
      location: targetUrl,
      redactedEvidence: "sourceMappingURL directive found in served response",
    });
  }

  // EXP-09: Secrets in served JS/HTML
  const secrets = findRedactedSecrets(body);
  for (const secret of secrets) {
    findings.push({
      checkId: "EXP-09",
      title: `Possible ${secret.name} exposed in served response`,
      severity: "CRITICAL",
      confidence: "LIKELY",
      category: "Exposed Secrets",
      location: targetUrl,
      redactedEvidence: `${secret.name}: ${secret.redacted}`,
    });
  }

  return findings;
}

const ACTIVE_EXPOSURE_PATHS: Array<{
  checkId: string;
  path: string;
  title: string;
  severity: Severity;
  category: string;
}> = [
  { checkId: "EXP-01", path: "/.env", title: "Exposed .env file", severity: "CRITICAL", category: "Exposed Secrets" },
  { checkId: "EXP-02", path: "/.git/config", title: "Exposed .git/config", severity: "HIGH", category: "Source Exposure" },
  { checkId: "EXP-03", path: "/backup.zip", title: "Exposed backup archive", severity: "HIGH", category: "Backup Exposure" },
  { checkId: "EXP-05", path: "/swagger.json", title: "Exposed API documentation", severity: "MEDIUM", category: "Debug & Docs" },
  { checkId: "EXP-07", path: "/.vscode/settings.json", title: "Exposed IDE configuration", severity: "LOW", category: "Config Hygiene" },
  { checkId: "EXP-08", path: "/package.json", title: "Exposed package.json manifest", severity: "INFO", category: "Config Hygiene" },
];

export async function runActiveExposureChecks(
  client: SafeHttpClient,
  targetUrl: string
): Promise<RawFinding[]> {
  const findings: RawFinding[] = [];

  for (const probe of ACTIVE_EXPOSURE_PATHS) {
    if (client.isAborted) break;
    const probeUrl = new URL(probe.path, targetUrl).toString();
    const res = await client.get(probeUrl);
    if (!res) continue;

    if (res.status === 200) {
      findings.push({
        checkId: probe.checkId,
        title: probe.title,
        severity: probe.severity,
        confidence: "CONFIRMED",
        category: probe.category,
        location: probeUrl,
        redactedEvidence: `HTTP 200 OK at ${probe.path}`,
      });
    }
  }

  return findings;
}
