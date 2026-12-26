import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { photoUpdateSchema } from "@/lib/gallery/validation";
import { deleteImage } from "@/lib/cloudinary";
import { logAdminAudit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

export async function PATCH(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const admin = await requireAdmin();
    const existing = await prisma.galleryPhoto.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }

    const raw = await req.json().catch(() => ({}));
    const parsed = photoUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid photo update." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.albumId && d.albumId !== existing.albumId) {
      const targetAlbum = await prisma.galleryAlbum.findUnique({ where: { id: d.albumId } });
      if (!targetAlbum) {
        return NextResponse.json({ error: "Target album not found." }, { status: 404 });
      }
    }

    const updated = await prisma.galleryPhoto.update({
      where: { id: params.id },
      data: {
        caption: d.caption,
        altText: d.altText,
        displayOrder: d.displayOrder,
        albumId: d.albumId,
      },
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "UPDATE_GALLERY_PHOTO",
      targetType: "GALLERY_PHOTO",
      targetId: updated.id,
      details: d,
      ipAddress: getClientIp(req.headers),
    });

    revalidatePath("/gallery");
    revalidatePath("/");

    return NextResponse.json({ success: true, photo: updated });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message || "Failed to update photo" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const admin = await requireAdmin();
    const photo = await prisma.galleryPhoto.findUnique({ where: { id: params.id } });
    if (!photo) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }

    await deleteImage(photo.cloudinaryPublicId).catch(() => false);
    await prisma.galleryPhoto.delete({ where: { id: params.id } });

    await logAdminAudit({
      adminId: admin.id,
      action: "DELETE_GALLERY_PHOTO",
      targetType: "GALLERY_PHOTO",
      targetId: params.id,
      details: { albumId: photo.albumId },
      ipAddress: getClientIp(req.headers),
    });

    revalidatePath("/gallery");
    revalidatePath("/");

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message || "Failed to delete photo" }, { status: 500 });
  }
}
