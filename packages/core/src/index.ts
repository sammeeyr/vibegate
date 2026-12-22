import { z } from "zod";

export const ScanModeSchema = z.enum(["REPO", "URL_PASSIVE", "URL_ACTIVE"]);
export type ScanMode = z.infer<typeof ScanModeSchema>;

export const ScanStatusSchema = z.enum([
  "QUEUED",
  "RUNNING",
  "COMPLETED",
  "FAILED",
  "TIMED_OUT",
]);
export type ScanStatus = z.infer<typeof ScanStatusSchema>;

export const ReportTierSchema = z.enum(["FULL", "SUMMARY"]);
export type ReportTier = z.infer<typeof ReportTierSchema>;

export const SeveritySchema = z.enum([
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
  "INFO",
]);
export type Severity = z.infer<typeof SeveritySchema>;

export const ConfidenceSchema = z.enum(["CONFIRMED", "LIKELY", "POSSIBLE"]);
export type Confidence = z.infer<typeof ConfidenceSchema>;

export const ScanTargetInputSchema = z.object({
  target: z.string().trim().min(1, "Enter a website URL or Git repository URL"),
  mode: ScanModeSchema.optional(),
});
export type ScanTargetInput = z.infer<typeof ScanTargetInputSchema>;
