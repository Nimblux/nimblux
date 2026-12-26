import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    const hackathon = await prisma.hackathon.findFirst({
      where: { OR: [{ id: params.id }, { slug: params.id }] },
    });
    if (!hackathon) {
      return NextResponse.json({ error: "Hackathon not found" }, { status: 404 });
    }

    const reg = await prisma.hackathonRegistration.findUnique({
      where: {
        hackathonId_userId: { hackathonId: hackathon.id, userId: user.id },
      },
    });

    if (!reg) {
      return NextResponse.json({ error: "You are not registered for this hackathon." }, { status: 404 });
    }

    let checkInCode = reg.checkInCode;
    if (!checkInCode) {
      checkInCode = `NMX-CHK-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
      await prisma.hackathonRegistration.update({
        where: { id: reg.id },
        data: { checkInCode },
      });
    }

    const qrDataUrl = await QRCode.toDataURL(checkInCode, { width: 240, margin: 1 });

    return NextResponse.json({
      checkInCode,
      checkedIn: reg.checkedIn,
      checkedInAt: reg.checkedInAt,
      qrDataUrl,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to load check-in pass" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    const hackathon = await prisma.hackathon.findFirst({
      where: { OR: [{ id: params.id }, { slug: params.id }] },
    });
    if (!hackathon) {
      return NextResponse.json({ error: "Hackathon not found" }, { status: 404 });
    }

    if (hackathon.createdById !== user.id && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Only the hackathon organizer or admin can mark attendance." },
        { status: 403 }
      );
    }

    const { checkInCode, registrationId } = await req.json().catch(() => ({}));
    if (!checkInCode && !registrationId) {
      return NextResponse.json(
        { error: "checkInCode or registrationId is required." },
        { status: 400 }
      );
    }

    const target = await prisma.hackathonRegistration.findFirst({
      where: {
        hackathonId: hackathon.id,
        ...(checkInCode ? { checkInCode: String(checkInCode).trim().toUpperCase() } : { id: registrationId }),
      },
    });

    if (!target) {
      return NextResponse.json({ error: "Participant registration not found." }, { status: 404 });
    }

    const updated = await prisma.hackathonRegistration.update({
      where: { id: target.id },
      data: {
        checkedIn: true,
        checkedInAt: target.checkedInAt || new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      registration: updated,
      message: `${updated.name} checked in successfully.`,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Check-in failed" }, { status: 500 });
  }
}
