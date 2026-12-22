import PgBoss from "pg-boss";
import { z } from "zod";
import { SafeHttpClient } from "./safe-http.js";
import { runActiveExposureChecks, runPassiveChecks } from "./checks/url-checks.js";

const ScanJobSchema = z.object({
  scanId: z.string(),
  targetUrl: z.string().url(),
  mode: z.enum(["REPO", "URL_PASSIVE", "URL_ACTIVE"]),
});

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to start the ShieldScan worker");
  }

  const boss = new PgBoss(connectionString);
  await boss.start();

  await boss.work("scan-jobs", async (jobs) => {
    for (const job of jobs) {
      const parsed = ScanJobSchema.safeParse(job.data);
      if (!parsed.success) continue;

      const { scanId, targetUrl, mode } = parsed.data;
      const client = new SafeHttpClient({ maxRequests: 60, minIntervalMs: 1000 });

      if (mode === "URL_PASSIVE") {
        const findings = await runPassiveChecks(client, targetUrl);
        console.log(`Scan ${scanId} (URL_PASSIVE) finished with ${findings.length} findings`);
      } else if (mode === "URL_ACTIVE") {
        const passive = await runPassiveChecks(client, targetUrl);
        const active = await runActiveExposureChecks(client, targetUrl);
        console.log(
          `Scan ${scanId} (URL_ACTIVE) finished with ${passive.length + active.length} findings`
        );
      }
    }
  });

  console.log("ShieldScan pg-boss worker listening on queue: scan-jobs");
}

if (process.env.NODE_ENV !== "test") {
  main().catch((err) => {
    console.error("Worker error:", err);
    process.exit(1);
  });
}
