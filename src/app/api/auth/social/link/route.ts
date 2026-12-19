import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AUTH_COOKIE_NAME, SESSION_HINT_COOKIE_NAME, comparePassword, signJwt } from "@/lib/auth";
import { checkRateLimit, sanitizeRedirectPath } from "@/lib/security";
import { getClientIp, timingSafeOtpCompare } from "@/lib/otp";
import {
  PENDING_LINK_COOKIE,
  PendingSocialLinkPayload,
  getProviderDisplayName,
  maskEmailForDisplay,
  verifySignedPayload,
} from "@/lib/social-auth";

function readPendingLinkCookie(req: NextRequest): PendingSocialLinkPayload | null {
  const token = req.cookies.get(PENDING_LINK_COOKIE)?.value;
  const payload = verifySignedPayload<PendingSocialLinkPayload>(token);
  if (!payload || !payload.existingUserId || !payload.provider || !payload.providerAccountId) {
    return null;
  }
  if (!payload.exp || Date.now() > payload.exp) {
    return null;
  }
  return payload;
}

export async function GET(req: NextRequest) {
  const pending = readPendingLinkCookie(req);
  if (!pending) {
    return NextResponse.json({ pending: false }, { status: 200 });
  }

  const user = await prisma.user.findUnique({
    where: { id: pending.existingUserId },
    select: { id: true, passwordHash: true, status: true },
  });

  if (!user || user.status === "SUSPENDED") {
    return NextResponse.json({ pending: false }, { status: 200 });
  }

  return NextResponse.json({
    pending: true,
    provider: pending.provider,
    providerLabel: getProviderDisplayName(pending.provider),
    emailHint: maskEmailForDisplay(pending.email),
    hasPassword: Boolean(user.passwordHash),
    redirectTarget: sanitizeRedirectPath(pending.redirectTarget, "/dashboard"),
  });
}

export async function POST(req: NextRequest) {
  const pending = readPendingLinkCookie(req);
  if (!pending) {
    return NextResponse.json(
      { error: "Your account-linking verification session has expired. Please start social sign-in again." },
      { status: 400 }
    );
  }

  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`social-link:${ip}:${pending.existingUserId}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many verification attempts. Please wait a few minutes before trying again." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const method = body?.method === "otp" ? "otp" : "password";

  const user = await prisma.user.findUnique({
    where: { id: pending.existingUserId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      passwordHash: true,
      profileImage: true,
      profileImageUrl: true,
      emailVerifiedAt: true,
    },
  });

  if (!user || user.status === "SUSPENDED") {
    return NextResponse.json({ error: "Account not found or suspended." }, { status: 403 });
  }

  if (method === "password") {
    const password = typeof body?.password === "string" ? body.password : "";
    if (!user.passwordHash || !password) {
      return NextResponse.json(
        { error: "Enter your existing account password or verify via email code." },
        { status: 400 }
      );
    }
    const valid = await comparePassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Incorrect password. Check your password or verify with a 6-digit email code." },
        { status: 401 }
      );
    }
  } else {
    const otp = typeof body?.otp === "string" ? body.otp.trim() : "";
    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json({ error: "Enter the 6-digit verification code sent to your email." }, { status: 400 });
    }
    const verification = await prisma.emailVerification.findFirst({
      where: { email: user.email, verifiedAt: null },
      orderBy: { createdAt: "desc" },
    });
    if (!verification || new Date() > new Date(verification.expiresAt)) {
      return NextResponse.json(
        { error: "Verification code expired or missing. Request a new code." },
        { status: 400 }
      );
    }
    if (verification.attempts >= verification.maxAttempts) {
      return NextResponse.json(
        { error: "Too many invalid code attempts. Request a new verification code." },
        { status: 400 }
      );
    }
    const isValid = timingSafeOtpCompare(user.email, otp, verification.otpHash);
    if (!isValid) {
      await prisma.emailVerification.update({
        where: { id: verification.id },
        data: { attempts: { increment: 1 } },
      });
      return NextResponse.json({ error: "Invalid verification code." }, { status: 400 });
    }
    await prisma.emailVerification.update({
      where: { id: verification.id },
      data: { verifiedAt: new Date() },
    });
  }

  // Ownership verified! Safely link the new provider identity to this existing account.
  await prisma.$transaction(async (tx) => {
    const alreadyLinked = await tx.socialAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: pending.provider,
          providerAccountId: pending.providerAccountId,
        },
      },
    });
    if (!alreadyLinked) {
      await tx.socialAccount.create({
        data: {
          userId: user.id,
          provider: pending.provider,
          providerAccountId: pending.providerAccountId,
          email: pending.email,
          emailVerified: true,
        },
      });
    }
    await tx.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerifiedAt: user.emailVerifiedAt || new Date(),
        status: user.status === "PENDING_VERIFICATION" ? "ACTIVE" : user.status,
        profileImage: user.profileImage || user.profileImageUrl || pending.picture || null,
        profileImageUrl: user.profileImageUrl || user.profileImage || pending.picture || null,
      },
    });
  });

  const token = signJwt({ id: user.id, email: user.email, role: user.role });
  const redirectUrl =
    user.role === "ADMIN" && pending.redirectTarget === "/dashboard"
      ? "/admin"
      : sanitizeRedirectPath(pending.redirectTarget, "/dashboard");

  const res = NextResponse.json({ success: true, redirectUrl });
  res.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
    res.cookies.set(SESSION_HINT_COOKIE_NAME, "1", {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
  res.cookies.delete(PENDING_LINK_COOKIE);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.delete(PENDING_LINK_COOKIE);
  return res;
}
