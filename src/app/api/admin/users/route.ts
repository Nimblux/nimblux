import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { logAdminAudit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(500, Math.max(1, parseInt(searchParams.get("limit") || "250", 10) || 250));
    const q = searchParams.get("q")?.trim();
    const skip = (page - 1) * limit;

    const where = q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
            { organizationName: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : undefined;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          college: true,
          degree: true,
          isOrganizer: true,
          isVerifiedOrganizer: true,
          organizationName: true,
          createdAt: true,
          _count: {
            select: { opportunities: true, bookmarks: true },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return NextResponse.json({
      users,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const { userId, role, status, isVerifiedOrganizer, isOrganizer } = await req.json();

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 });
    }

    const ALLOWED_ROLES = ["USER", "ORGANIZER", "MODERATOR", "ADMIN"];
    const ALLOWED_STATUSES = ["ACTIVE", "PENDING_VERIFICATION", "SUSPENDED"];

    if (role !== undefined && !ALLOWED_ROLES.includes(role)) {
      return NextResponse.json({ error: "Invalid user role" }, { status: 400 });
    }
    if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid user status" }, { status: 400 });
    }
    if (userId === admin.id && (role && role !== "ADMIN" || status === "SUSPENDED")) {
      return NextResponse.json({ error: "Admins cannot demote or suspend their own active account" }, { status: 400 });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        role: role !== undefined ? role : undefined,
        status: status !== undefined ? status : undefined,
        isVerifiedOrganizer: isVerifiedOrganizer !== undefined ? Boolean(isVerifiedOrganizer) : undefined,
        isOrganizer: isOrganizer !== undefined ? Boolean(isOrganizer) : undefined,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        isOrganizer: true,
        isVerifiedOrganizer: true,
        organizationName: true,
      },
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "USER_UPDATED",
      targetType: "USER",
      targetId: userId,
      details: { role, status, isVerifiedOrganizer, isOrganizer },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ success: true, user: updated });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 });
    }

    if (userId === admin.id) {
      return NextResponse.json({ error: "You cannot delete your own administrator account" }, { status: 400 });
    }

    await prisma.user.delete({ where: { id: userId } });

    await logAdminAudit({
      adminId: admin.id,
      action: "USER_DELETED",
      targetType: "USER",
      targetId: userId,
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ success: true, message: "User deleted" });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
