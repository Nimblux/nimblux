import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { deleteImage } from "@/lib/cloudinary";
import { certificateAssetUpdateSchema } from "@/lib/certificates/validation";
import { logAdminAudit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

export async function PATCH(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    const existing = await prisma.certificateAsset.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    }

    if (user.role !== "ADMIN" && existing.uploadedBy !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const raw = await req.json().catch(() => ({}));
    const parsed = certificateAssetUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const isAdmin = user.role === "ADMIN";
    const updateData: any = {};

    if (d.name !== undefined) updateData.name = d.name;
    if (d.signatureMode !== undefined) updateData.signatureMode = d.signatureMode;
    if (d.typedConfig !== undefined) updateData.typedConfig = d.typedConfig;
    if (d.signatoryName !== undefined) updateData.signatoryName = d.signatoryName;
    if (d.signatoryDesignation !== undefined) updateData.signatoryDesignation = d.signatoryDesignation;
    if (d.signatoryOrg !== undefined) updateData.signatoryOrg = d.signatoryOrg;
    if (d.isActive !== undefined) updateData.isActive = d.isActive;
    if (d.isArchived !== undefined) updateData.isArchived = d.isArchived;

    // Replace signature graphic/config safely: bump asset version without modifying frozen snapshots
    if (d.url !== undefined || d.replaceImage || d.typedConfig !== undefined) {
      if (d.url !== undefined) updateData.url = d.url;
      if (d.publicId !== undefined) updateData.publicId = d.publicId;
      if (d.width !== undefined) updateData.width = d.width;
      if (d.height !== undefined) updateData.height = d.height;
      if (d.format !== undefined) updateData.format = d.format;
      updateData.version = { increment: 1 };
    }

    if (isAdmin) {
      if (d.visibility !== undefined) updateData.visibility = d.visibility;
      if (d.allowedOrganizerIds !== undefined) {
        updateData.allowedOrganizerIds = JSON.stringify(d.allowedOrganizerIds);
      }
    }

    const updated = await prisma.certificateAsset.update({
      where: { id: existing.id },
      data: updateData,
    });

    if (isAdmin) {
      await logAdminAudit({
        adminId: user.id,
        action: d.isActive === false ? "REVOKE_CERTIFICATE_ASSET" : "UPDATE_CERTIFICATE_ASSET",
        targetType: "CERTIFICATE_ASSET",
        targetId: updated.id,
        details: {
          isActive: updated.isActive,
          visibility: updated.visibility,
          version: updated.version,
        },
        ipAddress: getClientIp(req.headers),
      });
    }

    return NextResponse.json({ success: true, asset: updated });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to update asset." }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    const asset = await prisma.certificateAsset.findUnique({ where: { id: params.id } });
    if (!asset) {
      return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    }

    if (user.role !== "ADMIN" && asset.uploadedBy !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (asset.publicId) {
      const sharedRefCount = await prisma.certificateAsset.count({
        where: { publicId: asset.publicId, id: { not: asset.id } },
      });
      if (sharedRefCount === 0) {
        await deleteImage(asset.publicId).catch(() => false);
      }
    }

    await prisma.certificateAsset.delete({ where: { id: asset.id } });

    if (user.role === "ADMIN") {
      await logAdminAudit({
        adminId: user.id,
        action: "DELETE_CERTIFICATE_ASSET",
        targetType: "CERTIFICATE_ASSET",
        targetId: asset.id,
        details: { name: asset.name, type: asset.type },
        ipAddress: getClientIp(req.headers),
      });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to delete asset." }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const source = await prisma.certificateAsset.findUnique({ where: { id: params.id } });
    if (!source) {
      return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    }

    const isOwner = source.uploadedBy === user.id;
    const isAdmin = user.role === "ADMIN";
    const isPublic = source.visibility === "PUBLIC" && source.isActive && !source.isArchived;
    if (!isAdmin && !isOwner && !isPublic) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const duplicated = await prisma.certificateAsset.create({
      data: {
        name: `${source.name} (Copy)`,
        type: source.type,
        url: source.url,
        publicId: source.publicId,
        width: source.width,
        height: source.height,
        format: source.format,
        signatureMode: source.signatureMode,
        typedConfig: source.typedConfig,
        signatoryName: source.signatoryName,
        signatoryDesignation: source.signatoryDesignation,
        signatoryOrg: source.signatoryOrg || user.organizationName || null,
        visibility: isAdmin ? source.visibility : "PRIVATE",
        isProtected: source.isProtected,
        isActive: true,
        isArchived: false,
        duplicatedFromId: source.id,
        version: 1,
        uploadedBy: user.id,
      },
    });

    if (isAdmin) {
      await logAdminAudit({
        adminId: user.id,
        action: "DUPLICATE_CERTIFICATE_ASSET",
        targetType: "CERTIFICATE_ASSET",
        targetId: duplicated.id,
        details: { duplicatedFromId: source.id, name: duplicated.name },
        ipAddress: getClientIp(req.headers),
      });
    }

    return NextResponse.json({ success: true, asset: duplicated });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to duplicate asset." }, { status: 500 });
  }
}
