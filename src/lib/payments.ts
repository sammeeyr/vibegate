import crypto from "node:crypto";

export type PaymentProvider =
  | "paystack"
  | "flutterwave"
  | "monnify"
  | "paypal"
  | "bank_transfer";

export function verifyPaystackSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = crypto
    .createHmac("sha512", secret)
    .update(rawBody)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signatureHeader, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyFlutterwaveSignature(
  verifHashHeader: string | null,
  secretHash: string
): boolean {
  if (!verifHashHeader || !secretHash) return false;
  const a = Buffer.from(verifHashHeader, "utf8");
  const b = Buffer.from(secretHash, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyMonnifySignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = crypto
    .createHmac("sha512", secret)
    .update(rawBody)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signatureHeader, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function validatePaymentAmountAndCurrency(params: {
  paidAmount: number;
  paidCurrency: string;
  expectedUsdCents: number;
  expectedNgnKobo: number;
}): boolean {
  const currency = params.paidCurrency.toUpperCase();
  if (currency === "USD") {
    return params.paidAmount >= params.expectedUsdCents;
  }
  if (currency === "NGN") {
    return params.paidAmount >= params.expectedNgnKobo;
  }
  return false;
}
