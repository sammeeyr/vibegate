import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { redactSecret } from "../../worker/src/redact";
import { SafeHttpClient } from "../../worker/src/safe-http";
import { runActiveExposureChecks, runPassiveChecks } from "../../worker/src/checks/url-checks";
import { runRepoStaticChecks } from "../../worker/src/checks/repo-checks";

describe("Phase 3: Scan engine & worker", () => {
  it("redacts secrets to first 4 chars plus sha256 hash", () => {
    const raw = "sk_live_51SuperSecretKey123456";
    const redacted = redactSecret(raw);
    expect(redacted.startsWith("sk_l***[sha256:")).toBe(true);
    expect(redacted).not.toContain("SuperSecretKey");
  });

  it("enforces request budget and stops on repeated 429/5xx", async () => {
    const client = new SafeHttpClient({
      maxRequests: 2,
      minIntervalMs: 0,
      fetchImpl: async () => new Response("ok", { status: 200 }),
    });
    expect(await client.get("https://example.com/1")).not.toBeNull();
    expect(await client.get("https://example.com/2")).not.toBeNull();
    expect(await client.get("https://example.com/3")).toBeNull();
    expect(client.requestsUsed).toBe(2);

    const rateLimited = new SafeHttpClient({
      maxRequests: 10,
      minIntervalMs: 0,
      fetchImpl: async () => new Response("slow down", { status: 429 }),
    });
    await rateLimited.get("https://example.com/a");
    await rateLimited.get("https://example.com/b");
    await rateLimited.get("https://example.com/c");
    expect(rateLimited.isAborted).toBe(true);
  });

  it("detects passive and active exposure findings on vulnerable mock targets", async () => {
    const client = new SafeHttpClient({
      minIntervalMs: 0,
      fetchImpl: async (input) => {
        const url = String(input);
        if (url.endsWith("/.env")) {
          return new Response("DB_PASS=secret", { status: 200 });
        }
        if (url === "https://vuln.example.com") {
          return new Response(
            "<html><script>const k='sk_live_51SuperSecretKey123456'</script></html>",
            {
              status: 200,
              headers: {
                "access-control-allow-origin": "*",
                "access-control-allow-credentials": "true",
              },
            }
          );
        }
        return new Response("Not Found", { status: 404 });
      },
    });

    const passive = await runPassiveChecks(client, "https://vuln.example.com");
    expect(passive.some((f) => f.checkId === "HDR-01")).toBe(true);
    expect(passive.some((f) => f.checkId === "HDR-03")).toBe(true);
    expect(passive.some((f) => f.checkId === "EXP-09")).toBe(true);

    const active = await runActiveExposureChecks(client, "https://vuln.example.com");
    expect(active.some((f) => f.checkId === "EXP-01")).toBe(true);
  });

  it("detects repo issues on vulnerable fixture and stays clean on clean fixture", async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "shieldscan-fixture-"));
    try {
      const vulnDir = path.join(tmpDir, "vuln");
      const cleanDir = path.join(tmpDir, "clean");
      await fs.mkdir(vulnDir, { recursive: true });
      await fs.mkdir(cleanDir, { recursive: true });

      await fs.writeFile(path.join(vulnDir, ".env"), "SECRET=123\n");
      await fs.writeFile(
        path.join(vulnDir, "app.ts"),
        'export const key = process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY;\n'
      );
      await fs.writeFile(path.join(cleanDir, "app.ts"), 'export const ok = "hello";\n');

      const vulnFindings = await runRepoStaticChecks(vulnDir);
      expect(vulnFindings.some((f) => f.checkId === "REP-C")).toBe(true);
      expect(vulnFindings.some((f) => f.checkId === "REP-A")).toBe(true);

      const cleanFindings = await runRepoStaticChecks(cleanDir);
      expect(cleanFindings).toHaveLength(0);
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
