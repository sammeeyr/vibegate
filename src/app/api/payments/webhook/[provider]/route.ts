import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  validatePaymentAmountAndCurrency,
  verifyFlutterwaveSignature,
  verifyMonnifySignature,
  verifyPaystackSignature,
} from "@/lib/payments";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const rawBody = await req.text();

  let verified = false;
  if (provider === "paystack") {
    verified = verifyPaystackSignature(
      rawBody,
      req.headers.get("x-paystack-signature"),
      process.env.PAYSTACK_SECRET_KEY ?? ""
    );
  } else if (provider === "flutterwave") {
    verified = verifyFlutterwaveSignature(
      req.headers.get("verif-hash"),
      process.env.FLUTTERWAVE_SECRET_HASH ?? ""
    );
  } else if (provider === "monnify") {
    verified = verifyMonnifySignature(
      rawBody,
      req.headers.get("monnify-signature"),
      process.env.MONNIFY_SECRET_KEY ?? ""
    );
  } else {
    return NextResponse.json({ error: "Unsupported webhook provider" }, { status: 400 });
  }

  if (!verified) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as {
    eventId?: string;
    reference?: string;
    amount?: number;
    currency?: string;
  };

  if (!event.eventId || !event.reference) {
    return NextResponse.json({ error: "Missing eventId or reference" }, { status: 400 });
  }

  // Idempotency: ignore replayed providerEventId
  const existingEvent = await prisma.payment.findUnique({
    where: { providerEventId: event.eventId },
  });
  if (existingEvent) {
    return NextResponse.json({ ok: true, idempotent: true });
  }

  const payment = await prisma.payment.findUnique({
    where: { reference: event.reference },
    include: { plan: true },
  });
  if (!payment) {
    return NextResponse.json({ error: "Payment reference not found" }, { status: 404 });
  }

  const amountValid = validatePaymentAmountAndCurrency({
    paidAmount: event.amount ?? 0,
    paidCurrency: event.currency ?? "",
    expectedUsdCents: payment.plan.priceUsdCents,
    expectedNgnKobo: payment.plan.priceNgnKobo,
  });

  if (!amountValid) {
    return NextResponse.json(
      { error: "Underpayment or currency mismatch" },
      { status: 400 }
    );
  }

  const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await prisma.$transaction([
    prisma.payment.update({
      where: { id: payment.id },
      data: { status: "COMPLETED", providerEventId: event.eventId },
    }),
    prisma.subscription.create({
      data: {
        userId: payment.userId,
        planId: payment.planId,
        status: "ACTIVE",
        currentPeriodEnd: periodEnd,
        provider,
      },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
