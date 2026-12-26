import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { albumUpdateSchema } from "@/lib/gallery/validation";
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
    const existing = await prisma.galleryAlbum.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Album not found." }, { status: 404 });
    }

    const raw = await req.json().catch(() => ({}));
    const parsed = albumUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.galleryAlbum.update({
      where: { id: params.id },
      data: {
        title: d.title,
        description: d.description,
        category: d.category,
        eventId: d.eventId,
        hackathonId: d.hackathonId,
        eventDate: d.eventDate === null ? null : d.eventDate ? new Date(d.eventDate) : undefined,
        location: d.location,
        coverImage: d.coverImage === "" ? null : d.coverImage,
        isPublished: d.isPublished,
        isFeatured: d.isFeatured,
        isArchived: d.isArchived,
        allowDownloads: d.allowDownloads,
      },
      include: {
        photos: { orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }] },
        _count: { select: { photos: true } },
      },
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "UPDATE_GALLERY_ALBUM",
      targetType: "GALLERY_ALBUM",
      targetId: updated.id,
      details: d,
      ipAddress: getClientIp(req.headers),
    });

    revalidatePath("/gallery");
    revalidatePath(`/gallery/${updated.slug}`);
    revalidatePath("/");

    return NextResponse.json({ success: true, album: updated });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message || "Failed to update album" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const admin = await requireAdmin();
    const album = await prisma.galleryAlbum.findUnique({
      where: { id: params.id },
      include: { photos: { select: { cloudinaryPublicId: true } } },
    });

    if (!album) {
      return NextResponse.json({ error: "Album not found." }, { status: 404 });
    }

    // Delete Cloudinary photos in background
    await Promise.all(
      album.photos.map((p) => deleteImage(p.cloudinaryPublicId).catch(() => false))
    );

    await prisma.galleryAlbum.delete({ where: { id: params.id } });

    await logAdminAudit({
      adminId: admin.id,
      action: "DELETE_GALLERY_ALBUM",
      targetType: "GALLERY_ALBUM",
      targetId: params.id,
      details: { title: album.title, deletedPhotos: album.photos.length },
      ipAddress: getClientIp(req.headers),
    });

    revalidatePath("/gallery");
    revalidatePath(`/gallery/${album.slug}`);
    revalidatePath("/");

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message || "Failed to delete album" }, { status: 500 });
  }
}
