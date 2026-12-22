import fs from "node:fs/promises";
import path from "node:path";
import { findRedactedSecrets } from "../redact.js";
import type { RawFinding } from "./url-checks.js";

const IGNORED_DIRS = new Set(["node_modules", ".git", ".next", "dist"]);

const AI_BUILDER_PATTERNS: Array<{
  checkId: string;
  title: string;
  severity: RawFinding["severity"];
  regex: RegExp;
}> = [
  {
    checkId: "REP-A",
    title: "Service-role or secret key exposed with NEXT_PUBLIC_ prefix",
    severity: "CRITICAL",
    regex: /NEXT_PUBLIC_[A-Z0-9_]*(SERVICE_ROLE|SECRET|PRIVATE)[A-Z0-9_]*/,
  },
  {
    checkId: "REP-A",
    title: "Unsafe HTML rendering via dangerouslySetInnerHTML",
    severity: "MEDIUM",
    regex: /dangerouslySetInnerHTML\s*=\s*\{\{/,
  },
  {
    checkId: "REP-A",
    title: "Potential string-interpolated SQL query",
    severity: "HIGH",
    regex: /`SELECT\s+.*\$\{.*\}`/i,
  },
];

export async function runRepoStaticChecks(repoDir: string): Promise<RawFinding[]> {
  const findings: RawFinding[] = [];

  async function walk(dir: string) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const fullPath = path.join(dir, entry.name);
      const relPath = path.relative(repoDir, fullPath).replace(/\\/g, "/");

      if (entry.isDirectory()) {
        await walk(fullPath);
        continue;
      }

      // REP-C: Committed .env file
      if (entry.name === ".env" || entry.name === ".env.local") {
        findings.push({
          checkId: "REP-C",
          title: "Committed environment file in repository",
          severity: "CRITICAL",
          confidence: "CONFIRMED",
          category: "Config Hygiene",
          location: relPath,
          redactedEvidence: `File ${relPath} is present in repository`,
        });
      }

      // Only scan text/code files under 512 KB
      const stat = await fs.stat(fullPath);
      if (stat.size > 512 * 1024) continue;

      const content = await fs.readFile(fullPath, "utf8");

      // REP-S: Secrets
      for (const secret of findRedactedSecrets(content)) {
        findings.push({
          checkId: "REP-S",
          title: `Possible ${secret.name} in repository`,
          severity: "CRITICAL",
          confidence: "LIKELY",
          category: "Exposed Secrets",
          location: relPath,
          redactedEvidence: `${secret.name}: ${secret.redacted}`,
        });
      }

      // REP-A: AI-builder anti-patterns
      for (const rule of AI_BUILDER_PATTERNS) {
        if (rule.regex.test(content)) {
          findings.push({
            checkId: rule.checkId,
            title: rule.title,
            severity: rule.severity,
            confidence: "LIKELY",
            category: "Insecure Code Pattern",
            location: relPath,
            redactedEvidence: `Matched rule ${rule.checkId} in ${relPath}`,
          });
        }
      }
    }
  }

  await walk(repoDir);
  return findings;
}
