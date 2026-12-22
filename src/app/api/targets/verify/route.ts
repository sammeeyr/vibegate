import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyDnsTxt, verifyMetaTag, verifyWellKnownFile } from "@/lib/verification";

const VerifySchema = z.object({
  targetId: z.string().min(1),
  method: z.enum(["DNS_TXT", "META_TAG", "WELL_KNOWN"]),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = VerifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification request" }, { status: 400 });
  }

  const target = await prisma.target.findUnique({
    where: { id: parsed.data.targetId },
  });
  if (!target || !target.verificationToken) {
    return NextResponse.json({ error: "Target not found" }, { status: 404 });
  }

  const hostname = new URL(target.normalizedUrl).hostname;
  let verified = false;

  if (parsed.data.method === "DNS_TXT") {
    verified = await verifyDnsTxt(hostname, target.verificationToken);
  } else if (parsed.data.method === "META_TAG") {
    verified = await verifyMetaTag(target.normalizedUrl, target.verificationToken);
  } else {
    verified = await verifyWellKnownFile(target.normalizedUrl, target.verificationToken);
  }

  if (!verified) {
    return NextResponse.json(
      { verified: false, error: "Verification token not found yet" },
      { status: 422 }
    );
  }

  const updated = await prisma.target.update({
    where: { id: target.id },
    data: {
      isVerified: true,
      verificationMethod: parsed.data.method,
      verifiedAt: new Date(),
    },
  });

  return NextResponse.json({ verified: true, target: updated });
}
