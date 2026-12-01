import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { certificateAssetCreateSchema } from "@/lib/certificates/validation";
import { getSignedSignatureUrl } from "@/lib/cloudinary";
import { logAdminAudit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

function parseOrganizerIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return raw.split(",").map((s) => s.trim()).filter(Boolean);
  }
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const typeFilter = searchParams.get("type");
    const includeInactive = searchParams.get("includeInactive") === "true" && user.role === "ADMIN";
    const includeArchived = searchParams.get("includeArchived") === "true";
    const searchQ = searchParams.get("search")?.trim().toLowerCase() || "";

    const where: any = {};
    if (!includeInactive) {
      where.isActive = true;
    }
    if (!includeArchived) {
      where.isArchived = false;
    }

    if (user.role !== "ADMIN") {
      where.OR = [
        { uploadedBy: user.id },
        { visibility: "PUBLIC", isActive: true },
        {
          visibility: "AUTHORIZED_ORGANIZERS",
          isActive: true,
          allowedOrganizerIds: { contains: user.id },
        },
      ];
    }

    if (typeFilter && typeFilter !== "ALL") {
      where.type = typeFilter.toUpperCase();
    }

    const rows = await prisma.certificateAsset.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      take: 150,
      include: {
        uploader: { select: { id: true, name: true, organizationName: true } },
      },
    });

    // Strict post-filter on allowedOrganizerIds exact match & refresh signed URLs for authenticated Cloudinary assets
    const assets = rows
      .filter((a) => {
        if (searchQ) {
          const hay = [a.name, a.signatoryName, a.signatoryDesignation, a.signatoryOrg, a.id]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(searchQ)) return false;
        }
        if (user.role === "ADMIN" || a.uploadedBy === user.id) return true;
        if (!a.isActive || a.isArchived) return false;
        if (a.visibility === "PUBLIC") return true;
        if (a.visibility === "AUTHORIZED_ORGANIZERS") {
          return parseOrganizerIds(a.allowedOrganizerIds).includes(user.id);
        }
        return false;
      })
      .map((a) => {
        const isAuthenticatedCloudinary =
          Boolean(a.publicId) &&
          (a.url.includes("/authenticated/") || a.publicId!.startsWith("nimblux/signatures"));
        const refreshedUrl =
          isAuthenticatedCloudinary && a.publicId
            ? getSignedSignatureUrl(a.publicId, a.format || "png", 3600) || a.url
            : a.url;
        return {
          ...a,
          url: refreshedUrl,
          allowedOrganizerIdsList: parseOrganizerIds(a.allowedOrganizerIds),
        };
      });

    return NextResponse.json({ assets });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to load certificate assets." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const raw = await req.json().catch(() => ({}));
    const parsed = certificateAssetCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid asset payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const isAdmin = user.role === "ADMIN";
    const isSensitiveSignatureOrSeal = d.type === "SIGNATURE" || d.type === "SEAL";

    // Organizers can only create PRIVATE assets for their own organization
    const visibility = isAdmin ? d.visibility : "PRIVATE";
    const isProtected =
      d.isProtected !== undefined ? d.isProtected : isSensitiveSignatureOrSeal;
    const allowedIds =
      isAdmin && Array.isArray(d.allowedOrganizerIds)
        ? JSON.stringify(d.allowedOrganizerIds)
        : null;

    const asset = await prisma.certificateAsset.create({
      data: {
        name: d.name,
        type: d.type,
        url: d.url || "",
        publicId: d.publicId || null,
        width: d.width || null,
        height: d.height || null,
        format: d.format || null,
        signatureMode: d.signatureMode || "UPLOAD",
        typedConfig: d.typedConfig || null,
        signatoryName: d.signatoryName || null,
        signatoryDesignation: d.signatoryDesignation || null,
        signatoryOrg: d.signatoryOrg || user.organizationName || null,
        visibility,
        isProtected,
        isActive: d.isActive !== false,
        isArchived: Boolean(d.isArchived),
        allowedOrganizerIds: allowedIds,
        uploadedBy: user.id,
      },
    });

    if (isAdmin) {
      await logAdminAudit({
        adminId: user.id,
        action: "CREATE_CERTIFICATE_ASSET",
        targetType: "CERTIFICATE_ASSET",
        targetId: asset.id,
        details: { type: asset.type, name: asset.name, visibility: asset.visibility },
        ipAddress: getClientIp(req.headers),
      });
    }

    return NextResponse.json({ success: true, asset });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to save asset." }, { status: 500 });
  }
}
