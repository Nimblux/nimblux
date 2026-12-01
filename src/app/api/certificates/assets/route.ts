import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { certificateAssetCreateSchema } from "@/lib/certificates/validation";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const typeFilter = searchParams.get("type");

    const where: any =
      user.role === "ADMIN"
        ? {}
        : {
            OR: [{ visibility: "PUBLIC" }, { uploadedBy: user.id }],
          };

    if (typeFilter && typeFilter !== "ALL") {
      where.type = typeFilter.toUpperCase();
    }

    const assets = await prisma.certificateAsset.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      take: 100,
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

    // Only admins can publish global PUBLIC / ADMIN_ONLY assets; private signatures default protected
    const visibility = isAdmin ? d.visibility : "PRIVATE";
    const isProtected =
      d.isProtected !== undefined ? d.isProtected : isSensitiveSignatureOrSeal;

    const asset = await prisma.certificateAsset.create({
      data: {
        name: d.name,
        type: d.type,
        url: d.url,
        publicId: d.publicId || null,
        width: d.width || null,
        height: d.height || null,
        format: d.format || null,
        signatoryName: d.signatoryName || null,
        signatoryDesignation: d.signatoryDesignation || null,
        signatoryOrg: d.signatoryOrg || null,
        visibility,
        isProtected,
        uploadedBy: user.id,
      },
    });

    return NextResponse.json({ success: true, asset });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to save asset." }, { status: 500 });
  }
}
