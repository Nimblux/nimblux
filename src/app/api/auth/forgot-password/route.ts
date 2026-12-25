import { publicSiteOrigin } from "@/lib/site-origin";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientIp, normalizeEmail } from "@/lib/otp";
import { checkRateLimit, getHmacSecret } from "@/lib/security";
import { sendPasswordResetEmail } from "@/lib/email";

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

function hashResetToken(token: string): string {
  return crypto
    .createHmac("sha256", getHmacSecret())
    .update(`reset:${token}`)
    .digest("hex");
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const normalizedEmail = normalizeEmail(body.email);

    if (!normalizedEmail) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(req.headers);
    const ipRate = checkRateLimit(`pwd-reset-ip:${clientIp}`, 10, 60 * 60 * 1000);
    const emailRate = checkRateLimit(`pwd-reset-email:${normalizedEmail}`, 3, 60 * 60 * 1000);

    if (!ipRate.allowed || !emailRate.allowed) {
      return NextResponse.json(
        { error: "Too many password reset requests. Please try again later." },
        { status: 429 }
      );
    }

    // Always return generic success message to prevent email enumeration
    const genericResponse = NextResponse.json({
      success: true,
      message: "If an account exists for this email address, a password reset link has been sent.",
    });

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, name: true, status: true },
    });

    if (!user || user.status === "SUSPENDED") {
      return genericResponse;
    }

    const now = new Date();
    // Invalidate any previous unused tokens for this email
    await prisma.passwordResetToken.updateMany({
      where: { email: normalizedEmail, usedAt: null, expiresAt: { gt: now } },
      data: { expiresAt: now },
    });

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashResetToken(rawToken);

    await prisma.passwordResetToken.create({
      data: {
        email: normalizedEmail,
        tokenHash,
        expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
        ipAddress: clientIp,
      },
    });

    const baseUrl = publicSiteOrigin(process.env.NEXT_PUBLIC_APP_URL);
    const resetUrl = `${baseUrl}/reset-password?token=${rawToken}`;

    await sendPasswordResetEmail({
      to: normalizedEmail,
      name: user.name,
      resetUrl,
    }).catch(() => {});

    return genericResponse;
  } catch {
    return NextResponse.json(
      { error: "Failed to process password reset request." },
      { status: 500 }
    );
  }
}
