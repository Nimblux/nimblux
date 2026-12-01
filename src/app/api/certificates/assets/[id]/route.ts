import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { deleteImage } from "@/lib/cloudinary";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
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
      await deleteImage(asset.publicId).catch(() => false);
    }

    await prisma.certificateAsset.delete({ where: { id: asset.id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to delete asset." }, { status: 500 });
  }
}
