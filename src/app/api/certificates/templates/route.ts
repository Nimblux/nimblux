import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { ensureBuiltInTemplatesSeeded } from "@/lib/certificates/service";
import { templateCreateSchema } from "@/lib/certificates/validation";
import { logAdminAudit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json(
        { error: "Forbidden: Organizer or administrator role required." },
        { status: 403 }
      );
    }

    await ensureBuiltInTemplatesSeeded(user.role === "ADMIN" ? user.id : undefined);

    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get("status");

    const where: any = { isActive: true };

    if (user.role === "ADMIN") {
      if (statusFilter && statusFilter !== "ALL") {
        where.approvalStatus = statusFilter.toUpperCase();
      }
    } else {
      // Organizers only see approved public/organizer templates + their own templates
      where.OR = [
        {
          approvalStatus: "APPROVED",
          visibility: { in: ["PUBLIC", "APPROVED_ORGANIZERS"] },
        },
        { createdBy: user.id },
      ];
    }

    const templates = await prisma.certificateTemplate.findMany({
      where,
      orderBy: [{ isBuiltIn: "desc" }, { createdAt: "desc" }],
      include: {
        creator: { select: { id: true, name: true, organizationName: true } },
        _count: { select: { issuedCertificates: true } },
      },
    });

    return NextResponse.json({ templates });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to load templates" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json(
        { error: "Forbidden: Only administrators and organizers can create certificate templates." },
        { status: 403 }
      );
    }

    const raw = await req.json().catch(() => ({}));
    const parsed = templateCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid template data." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const layoutJson =
      typeof data.layoutConfiguration === "string"
        ? data.layoutConfiguration
        : JSON.stringify(data.layoutConfiguration);

    const isAdmin = user.role === "ADMIN";
    const approvalStatus = isAdmin
      ? data.approvalStatus || "APPROVED"
      : data.approvalStatus === "DRAFT"
      ? "DRAFT"
      : "PENDING";

    const visibility = isAdmin ? data.visibility : "PRIVATE";

    const template = await prisma.certificateTemplate.create({
      data: {
        name: data.name,
        description: data.description || null,
        category: data.category,
        isBuiltIn: false,
        backgroundAsset: data.backgroundAsset || null,
        backgroundPublicId: data.backgroundPublicId || null,
        layoutConfiguration: layoutJson,
        width: data.width,
        height: data.height,
        orientation: data.orientation,
        createdBy: user.id,
        organizationId: user.id,
        visibility,
        approvalStatus,
      },
    });

    if (isAdmin) {
      await logAdminAudit({
        adminId: user.id,
        action: "CREATE_CERTIFICATE_TEMPLATE",
        targetType: "TEMPLATE",
        targetId: template.id,
        details: { name: template.name },
        ipAddress: getClientIp(req.headers),
      });
    }

    return NextResponse.json({ success: true, template });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to create template" }, { status: 500 });
  }
}
