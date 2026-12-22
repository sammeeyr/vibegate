import { describe, expect, it } from "vitest";
import { ScanTargetInputSchema } from "@shieldscan/core";

describe("@shieldscan/core schemas", () => {
  it("validates a non-empty scan target", () => {
    const res = ScanTargetInputSchema.safeParse({ target: "https://example.com" });
    expect(res.success).toBe(true);
  });

  it("rejects an empty scan target", () => {
    const res = ScanTargetInputSchema.safeParse({ target: "   " });
    expect(res.success).toBe(false);
  });
});
