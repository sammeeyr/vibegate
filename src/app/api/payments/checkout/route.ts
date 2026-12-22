import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";

const CheckoutSchema = z.object({
  provider: z.enum(["paystack", "flutterwave", "monnify", "paypal", "bank_transfer"]),
  currency: z.enum(["USD", "NGN"]),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = CheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid checkout request" }, { status: 400 });
  }

  const userId = req.headers.get("x-user-id") ?? "demo-user";
  const plan =
    (await prisma.plan.findUnique({ where: { code: "pro_monthly" } })) ??
    (await prisma.plan.create({
      data: {
        code: "pro_monthly",
        name: "ShieldScan Pro Monthly",
        priceUsdCents: 500,
        priceNgnKobo: 500000,
        scansPerMonth: 60,
      },
    }));

  // Server decides amount from DB plan, never from client
  const amount =
    parsed.data.currency === "USD" ? plan.priceUsdCents : plan.priceNgnKobo;
  const reference = `shd_${crypto.randomBytes(8).toString("hex")}`;

  const payment = await prisma.payment.create({
    data: {
      userId,
      planId: plan.id,
      provider: parsed.data.provider,
      reference,
      amount,
      currency: parsed.data.currency,
      status: "PENDING",
    },
  });

  return NextResponse.json(
    {
      reference: payment.reference,
      amount: payment.amount,
      currency: payment.currency,
      provider: payment.provider,
      bankTransferDetails:
        parsed.data.provider === "bank_transfer"
          ? {
              accountName: "iamSea AI Ltd",
              reference: payment.reference,
              note: "Include this exact reference when transferring.",
            }
          : undefined,
    },
    { status: 201 }
  );
}
