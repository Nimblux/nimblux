import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();

    const opportunity = await prisma.opportunity.findUnique({
      where: { id: params.id },
      select: { id: true, createdById: true },
    });

    if (!opportunity) {
      return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
    }

    if (opportunity.createdById !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const registrations = await prisma.opportunityRegistration.findMany({
      where: { opportunityId: params.id },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            profileImage: true,
            college: true,
            degree: true,
            graduationYear: true,
            githubUrl: true,
            linkedinUrl: true,
            portfolioUrl: true,
            skills: true,
            phone: true,
          },
        },
      },
    });

    return NextResponse.json({ registrations });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch registrations";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json(
      { error: message },
      { status }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();

    const opportunity = await prisma.opportunity.findUnique({
      where: { id: params.id },
      select: { id: true, createdById: true },
    });

    if (!opportunity) {
      return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
    }

    if (opportunity.createdById !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const { registrationId, status, attendanceMarked, progress } = body;

    if (!registrationId || typeof registrationId !== "string") {
      return NextResponse.json({ error: "Registration ID required" }, { status: 400 });
    }

    const ALLOWED_REG_STATUSES = [
      "REGISTERED",
      "CONFIRMED",
      "CHECKED_IN",
      "COMPLETED",
      "CANCELLED",
    ] as const;

    if (status !== undefined && !ALLOWED_REG_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid registration status" }, { status: 400 });
    }

    const existingRegistration = await prisma.opportunityRegistration.findFirst({
      where: {
        id: registrationId,
        opportunityId: params.id,
      },
      select: { id: true },
    });

    if (!existingRegistration) {
      return NextResponse.json(
        { error: "Registration not found for this opportunity" },
        { status: 404 }
      );
    }

    const updated = await prisma.opportunityRegistration.update({
      where: { id: existingRegistration.id },
      data: {
        status: status || undefined,
        attendanceMarked: attendanceMarked !== undefined ? Boolean(attendanceMarked) : undefined,
        progress: progress !== undefined ? progress : undefined,
      },
    });

    return NextResponse.json({
      success: true,
      registration: updated,
      message: "Registration updated successfully.",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update registration";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json(
      { error: message },
      { status }
    );
  }
}
