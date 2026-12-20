import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  REFERRAL_BONUS_POINTS,
  REFERRAL_COOKIE_NAME,
  normalizeReferralCode,
} from "@/lib/referral-code";

export type ReferralApplyResult =
  | { status: "applied"; attributionId: string; referrerId: string }
  | { status: "already_attributed" }
  | { status: "code_not_found" }
  | { status: "self_referral" }
  | { status: "invalid_code" };

/**
 * Record a referral attribution for a (newly verified) user and award the
 * referrer. Idempotent per referred user: the unique referredUserId plus
 * the pre-check make double-counting impossible, and self-referrals are
 * rejected. Safe to call on every signup path.
 */
export async function applyReferralAttribution(params: {
  referredUserId: string;
  code: unknown;
}): Promise<ReferralApplyResult> {
  const cleanedCode = normalizeReferralCode(params.code);
  if (!cleanedCode) return { status: "invalid_code" };

  const existing = await prisma.referralAttribution.findUnique({
    where: { referredUserId: params.referredUserId },
    select: { id: true },
  });
  if (existing) return { status: "already_attributed" };

  const referrer = await prisma.user.findUnique({
    where: { referralCode: cleanedCode },
    select: { id: true },
  });
  if (!referrer) return { status: "code_not_found" };
  if (referrer.id === params.referredUserId) return { status: "self_referral" };

  try {
    const attribution = await prisma.$transaction(async (tx) => {
      const created = await tx.referralAttribution.create({
        data: {
          referrerId: referrer.id,
          referredUserId: params.referredUserId,
          referralCode: cleanedCode,
          status: "QUALIFIED",
          pointsAwarded: REFERRAL_BONUS_POINTS,
        },
      });

      await tx.user.update({
        where: { id: params.referredUserId },
        data: { referredByCode: cleanedCode },
      });

      await tx.user.update({
        where: { id: referrer.id },
        data: { pointsBalance: { increment: REFERRAL_BONUS_POINTS } },
      });

      await tx.pointTransaction.create({
        data: {
          userId: referrer.id,
          amount: REFERRAL_BONUS_POINTS,
          reason: `Verified student referral (${cleanedCode})`,
          sourceType: "REFERRAL",
          sourceId: created.id,
        },
      });

      return created;
    });
    return { status: "applied", attributionId: attribution.id, referrerId: referrer.id };
  } catch (error: unknown) {
    // Unique referredUserId race: another request attributed first.
    const code = (error as { code?: string })?.code;
    if (code === "P2002") return { status: "already_attributed" };
    throw error;
  }
}

/**
 * Apply the ?ref= cookie captured at landing time for a brand-new /
 * newly-activated account. Never throws: a bad referral code must not
 * break signup. Clears the cookie on the response when one is provided.
 */
export async function applyReferralCookieForSignup(params: {
  req: NextRequest;
  userId: string;
  storedCode?: string | null;
  response?: NextResponse;
}): Promise<ReferralApplyResult | null> {
  try {
    const cookieCode = params.req.cookies.get(REFERRAL_COOKIE_NAME)?.value;
    const code = normalizeReferralCode(params.storedCode) || normalizeReferralCode(cookieCode);
    if (!code) return null;
    const result = await applyReferralAttribution({ referredUserId: params.userId, code });
    if (params.response && result.status !== "code_not_found") {
      params.response.cookies.delete(REFERRAL_COOKIE_NAME);
    }
    return result;
  } catch (error) {
    console.error("[referrals] signup attribution failed:", error instanceof Error ? error.message : "unknown");
    return null;
  }
}

export function clearReferralCookie(response: NextResponse) {
  response.cookies.delete(REFERRAL_COOKIE_NAME);
}
