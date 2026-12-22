import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  validatePaymentAmountAndCurrency,
  verifyFlutterwaveSignature,
  verifyPaystackSignature,
} from "./payments";

describe("Phase 6: Payment & webhook verification", () => {
  it("verifies valid Paystack HMAC-SHA512 signature and rejects forged ones", () => {
    const body = JSON.stringify({ eventId: "evt_1", reference: "shd_123" });
    const secret = "sk_test_secret";
    const validSig = crypto.createHmac("sha512", secret).update(body).digest("hex");

    expect(verifyPaystackSignature(body, validSig, secret)).toBe(true);
    expect(verifyPaystackSignature(body, "forged_sig", secret)).toBe(false);
    expect(verifyPaystackSignature(body, null, secret)).toBe(false);
  });

  it("verifies Flutterwave secret hash header", () => {
    expect(verifyFlutterwaveSignature("my-hash", "my-hash")).toBe(true);
    expect(verifyFlutterwaveSignature("wrong", "my-hash")).toBe(false);
  });

  it("rejects underpayments and wrong currencies", () => {
    expect(
      validatePaymentAmountAndCurrency({
        paidAmount: 500,
        paidCurrency: "USD",
        expectedUsdCents: 500,
        expectedNgnKobo: 500000,
      })
    ).toBe(true);

    expect(
      validatePaymentAmountAndCurrency({
        paidAmount: 499,
        paidCurrency: "USD",
        expectedUsdCents: 500,
        expectedNgnKobo: 500000,
      })
    ).toBe(false);

    expect(
      validatePaymentAmountAndCurrency({
        paidAmount: 500000,
        paidCurrency: "EUR",
        expectedUsdCents: 500,
        expectedNgnKobo: 500000,
      })
    ).toBe(false);
  });
});
