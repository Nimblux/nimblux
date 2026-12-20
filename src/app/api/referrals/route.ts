import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { applyReferralAttribution } from "@/lib/referrals";

export async function GET() {
  try {
    const session = await requireAuth();
    let user = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        referralCode: true,
        referredByCode: true,
        pointsBalance: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!user.referralCode) {
      const code = `NMX-${user.id.slice(-8).toUpperCase()}`;
      user = await prisma.user.update({
        where: { id: user.id },
        data: { referralCode: code },
        select: { id: true, referralCode: true, referredByCode: true, pointsBalance: true },
      });
    }

    const [referrals, transactions] = await Promise.all([
      prisma.referralAttribution.findMany({
        where: { referrerId: user.id },
        orderBy: { createdAt: "desc" },
        include: {
          referredUser: {
            select: { id: true, name: true, createdAt: true },
          },
        },
      }),
      prisma.pointTransaction.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    return NextResponse.json({
      referralCode: user.referralCode,
      referralUrl: `https://www.nimblux.xyz/register?ref=${user.referralCode}`,
      referredByCode: user.referredByCode,
      pointsBalance: user.pointsBalance,
      referralCount: referrals.length,
      referrals,
      transactions,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to load referrals";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const { code } = await req.json();
    const cleanedCode = String(code || "").trim().toUpperCase();

    if (!cleanedCode) {
      return NextResponse.json({ error: "Referral code is required" }, { status: 400 });
    }

    const result = await applyReferralAttribution({ referredUserId: session.id, code: cleanedCode });
    if (result.status === "already_attributed") {
      return NextResponse.json({ error: "A referral attribution is already recorded for your account." }, { status: 400 });
    }
    if (result.status === "code_not_found") {
      return NextResponse.json({ error: "Referral code not found." }, { status: 404 });
    }
    if (result.status === "self_referral") {
      return NextResponse.json({ error: "Self-referrals are not permitted." }, { status: 400 });
    }
    if (result.status !== "applied") {
      return NextResponse.json({ error: "Referral code is required" }, { status: 400 });
    }
    const attribution = { id: result.attributionId };

    return NextResponse.json({ success: true, attribution });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to apply referral code";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 500 });
  }
}
