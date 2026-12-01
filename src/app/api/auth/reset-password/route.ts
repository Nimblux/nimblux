import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { getClientIp } from "@/lib/otp";
import { checkRateLimit, getHmacSecret } from "@/lib/security";

function hashResetToken(token: string): string {
  return crypto
    .createHmac("sha256", getHmacSecret())
    .update(`reset:${token}`)
    .digest("hex");
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req.headers);
    const rate = checkRateLimit(`pwd-reset-submit:${clientIp}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Please wait 15 minutes and try again." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const token = typeof body.token === "string" ? body.token.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!token || token.length < 32) {
      return NextResponse.json(
        { error: "Invalid or missing password reset token." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const tokenHash = hashResetToken(token);
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    const now = new Date();
    if (!record || record.usedAt || record.expiresAt < now || record.attempts >= record.maxAttempts) {
      return NextResponse.json(
        { error: "This password reset link is invalid or has expired. Please request a new one." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email: record.email },
      select: { id: true, status: true },
    });

    if (!user || user.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "Account cannot be updated." },
        { status: 403 }
      );
    }

    const newHash = await hashPassword(password);

    await prisma.$transaction([
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: now },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: newHash,
          emailVerified: true,
          emailVerifiedAt: now,
          status: user.status === "PENDING_VERIFICATION" ? "ACTIVE" : user.status,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: "Your password has been securely updated. You can now sign in.",
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to reset password." },
      { status: 500 }
    );
  }
}
