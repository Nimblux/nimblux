import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { isSafeUrl } from "@/lib/url-safety";

export async function GET() {
  try {
    const user = await requireAuth();
    const application = await prisma.ambassadorApplication.findUnique({
      where: { userId: user.id },
    });
    return NextResponse.json({ application });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to load application";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const { college, city, graduationYear, motivation, linkedinUrl } = body;

    if (!college || !String(college).trim() || !motivation || !String(motivation).trim()) {
      return NextResponse.json(
        { error: "College name and motivation statement are required." },
        { status: 400 }
      );
    }

    if (linkedinUrl && String(linkedinUrl).trim() && !isSafeUrl(String(linkedinUrl))) {
      return NextResponse.json({ error: "Social URL must be a valid http(s) URL" }, { status: 400 });
    }

    const existing = await prisma.ambassadorApplication.findUnique({
      where: { userId: user.id },
    });
    if (existing) {
      return NextResponse.json(
        { error: "You already have an active Campus Ambassador application.", application: existing },
        { status: 400 }
      );
    }

    const application = await prisma.ambassadorApplication.create({
      data: {
        userId: user.id,
        college: String(college).trim().slice(0, 160),
        city: city ? String(city).trim().slice(0, 100) : null,
        graduationYear: graduationYear ? String(graduationYear).trim().slice(0, 16) : null,
        motivation: String(motivation).trim().slice(0, 3000),
        socialLinksJson: linkedinUrl ? JSON.stringify({ linkedin: String(linkedinUrl).trim() }) : null,
        status: "PENDING",
      },
    });

    return NextResponse.json({ success: true, application });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to submit ambassador application";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 500 });
  }
}
