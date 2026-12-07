import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendOtpEmail } from "@/lib/email";
import { checkOtpSendRateLimits, generateSecureOtp, getClientIp, issueOtpRecord } from "@/lib/otp";
import { PENDING_LINK_COOKIE, PendingSocialLinkPayload, verifySignedPayload } from "@/lib/social-auth";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(PENDING_LINK_COOKIE)?.value;
  const pending = verifySignedPayload<PendingSocialLinkPayload>(token);
  if (!pending || !pending.exp || Date.now() > pending.exp) {
    return NextResponse.json(
      { error: "Your linking session expired. Please restart social sign-in." },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: pending.existingUserId },
    select: { id: true, name: true, email: true, status: true },
  });
  if (!user || user.status === "SUSPENDED") {
    return NextResponse.json({ error: "Account not found or suspended." }, { status: 403 });
  }

  const clientIp = getClientIp(req.headers);
  const rate = await checkOtpSendRateLimits(user.email, clientIp);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: rate.reason || "Please wait before requesting another verification code." },
      { status: 429 }
    );
  }

  const otp = generateSecureOtp();
  await issueOtpRecord({
    normalizedEmail: user.email,
    otp,
    clientIp,
    userAgent: req.headers.get("user-agent") || undefined,
  });

  await sendOtpEmail({
    to: user.email,
    otp,
    name: user.name,
  });

  return NextResponse.json({
    success: true,
    message: "Verification code sent to your existing account email.",
  });
}
