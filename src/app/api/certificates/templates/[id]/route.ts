import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { logAdminAudit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

export async function GET(
  _req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    const template = await prisma.certificateTemplate.findUnique({
      where: { id: params.id },
    });
    if (!template) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    const canAccess =
      user.role === "ADMIN" ||
      template.createdBy === user.id ||
      (user.isOrganizer &&
        template.approvalStatus === "APPROVED" &&
        ["PUBLIC", "APPROVED_ORGANIZERS"].includes(template.visibility));

    if (!canAccess) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json({ template });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to load template" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    const existing = await prisma.certificateTemplate.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    if (user.role !== "ADMIN" && existing.createdBy !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const isAdmin = user.role === "ADMIN";

    const updateData: any = {
      name: typeof body.name === "string" ? body.name.trim() : undefined,
      description: body.description !== undefined ? body.description : undefined,
      category: typeof body.category === "string" ? body.category : undefined,
      backgroundAsset: body.backgroundAsset !== undefined ? body.backgroundAsset : undefined,
      layoutConfiguration:
        body.layoutConfiguration !== undefined
          ? typeof body.layoutConfiguration === "string"
            ? body.layoutConfiguration
            : JSON.stringify(body.layoutConfiguration)
          : undefined,
      width: typeof body.width === "number" ? body.width : undefined,
      height: typeof body.height === "number" ? body.height : undefined,
      orientation: typeof body.orientation === "string" ? body.orientation : undefined,
      pagePreset: typeof body.pagePreset === "string" ? body.pagePreset : undefined,
      version: body.layoutConfiguration !== undefined ? { increment: 1 } : undefined,
    };

    if (isAdmin) {
      if (typeof body.visibility === "string") updateData.visibility = body.visibility;
      if (typeof body.approvalStatus === "string") updateData.approvalStatus = body.approvalStatus;
      if (typeof body.isActive === "boolean") updateData.isActive = body.isActive;
    } else if (typeof body.approvalStatus === "string" && ["DRAFT", "PENDING"].includes(body.approvalStatus)) {
      updateData.approvalStatus = body.approvalStatus;
    }

    const updated = await prisma.certificateTemplate.update({
      where: { id: params.id },
      data: updateData,
    });

    if (isAdmin) {
      await logAdminAudit({
        adminId: user.id,
        action: "UPDATE_CERTIFICATE_TEMPLATE",
        targetType: "TEMPLATE",
        targetId: updated.id,
        details: { approvalStatus: updated.approvalStatus, visibility: updated.visibility, version: updated.version },
        ipAddress: getClientIp(req.headers),
      });
    }

    return NextResponse.json({ success: true, template: updated });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to update template" }, { status: 500 });
  }
}

export async function POST(
  _req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const source = await prisma.certificateTemplate.findUnique({ where: { id: params.id } });
    if (!source) {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    const canAccess =
      user.role === "ADMIN" ||
      source.createdBy === user.id ||
      (source.approvalStatus === "APPROVED" && ["PUBLIC", "APPROVED_ORGANIZERS"].includes(source.visibility));

    if (!canAccess) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const copy = await prisma.certificateTemplate.create({
      data: {
        name: `${source.name} (Copy)`,
        description: source.description,
        category: source.category,
        isBuiltIn: false,
        backgroundAsset: source.backgroundAsset,
        layoutConfiguration: source.layoutConfiguration,
        width: source.width,
        height: source.height,
        orientation: source.orientation,
        pagePreset: source.pagePreset,
        createdBy: user.id,
        organizationId: user.id,
        visibility: "PRIVATE",
        approvalStatus: user.role === "ADMIN" ? "APPROVED" : "DRAFT",
      },
    });

    return NextResponse.json({ success: true, template: copy });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to duplicate template" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    const existing = await prisma.certificateTemplate.findUnique({ where: { id: params.id } });
    if (!existing) return NextResponse.json({ error: "Template not found" }, { status: 404 });
    if (existing.isBuiltIn) {
      return NextResponse.json({ error: "Built-in templates cannot be deleted." }, { status: 400 });
    }
    if (user.role !== "ADMIN" && existing.createdBy !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.certificateTemplate.update({
      where: { id: params.id },
      data: { isActive: false },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to archive template" }, { status: 500 });
  }
}
