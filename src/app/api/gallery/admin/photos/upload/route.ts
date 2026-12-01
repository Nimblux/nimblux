import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { uploadImage } from "@/lib/cloudinary";
import {
  GALLERY_ALLOWED_MIME,
  GALLERY_MAX_FILE_BYTES,
  isValidGalleryImageSignature,
} from "@/lib/gallery/validation";
import { logAdminAudit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const formData = await req.formData();

    const albumId = formData.get("albumId") as string | null;
    if (!albumId) {
      return NextResponse.json({ error: "albumId is required." }, { status: 400 });
    }

    const album = await prisma.galleryAlbum.findUnique({ where: { id: albumId } });
    if (!album) {
      return NextResponse.json({ error: "Gallery album not found." }, { status: 404 });
    }

    const files = formData.getAll("files") as File[];
    const singleFile = formData.get("file") as File | null;
    const allFiles = files.length > 0 ? files : singleFile ? [singleFile] : [];

    if (allFiles.length === 0) {
      return NextResponse.json({ error: "Please select at least one photograph to upload." }, { status: 400 });
    }

    if (allFiles.length > 25) {
      return NextResponse.json({ error: "Maximum 25 photos per upload batch." }, { status: 400 });
    }

    const defaultCaption = (formData.get("caption") as string | null)?.trim() || null;
    const defaultAlt = (formData.get("altText") as string | null)?.trim();

    const maxOrderRes = await prisma.galleryPhoto.aggregate({
      where: { albumId },
      _max: { displayOrder: true },
    });
    let nextOrder = (maxOrderRes._max.displayOrder ?? -1) + 1;

    const uploadedPhotos: any[] = [];
    const errors: Array<{ fileName: string; error: string }> = [];

    for (const file of allFiles) {
      try {
        const mimeType = file.type.toLowerCase();
        if (!GALLERY_ALLOWED_MIME.has(mimeType)) {
          errors.push({ fileName: file.name, error: `Unsupported format (${file.type}). Use JPG, PNG, WEBP, or AVIF.` });
          continue;
        }
        if (file.size > GALLERY_MAX_FILE_BYTES) {
          errors.push({ fileName: file.name, error: "File exceeds 10MB limit." });
          continue;
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        if (!isValidGalleryImageSignature(buffer, mimeType)) {
          errors.push({ fileName: file.name, error: "Invalid image binary signature." });
          continue;
        }

        const result = await uploadImage(buffer, "gallery", file.name);
        const photo = await prisma.galleryPhoto.create({
          data: {
            albumId,
            imageUrl: result.url,
            cloudinaryPublicId: result.publicId,
            thumbnailUrl: result.thumbnailUrl || result.url,
            caption: defaultCaption,
            altText: defaultAlt || `${album.title} — event photograph`,
            width: result.width,
            height: result.height,
            displayOrder: nextOrder++,
            uploadedBy: admin.id,
          },
        });
        uploadedPhotos.push(photo);
      } catch (err: any) {
        errors.push({ fileName: file.name, error: err.message || "Upload failed" });
      }
    }

    // Automatically set coverImage if album didn't have one
    if (!album.coverImage && uploadedPhotos[0]) {
      await prisma.galleryAlbum.update({
        where: { id: albumId },
        data: { coverImage: uploadedPhotos[0].thumbnailUrl || uploadedPhotos[0].imageUrl },
      });
    }

    await logAdminAudit({
      adminId: admin.id,
      action: "UPLOAD_GALLERY_PHOTOS",
      targetType: "GALLERY_ALBUM",
      targetId: albumId,
      details: { uploadedCount: uploadedPhotos.length, failedCount: errors.length },
      ipAddress: getClientIp(req.headers),
    });

    revalidatePath("/gallery");
    revalidatePath(`/gallery/${album.slug}`);
    revalidatePath("/");

    return NextResponse.json({
      success: uploadedPhotos.length > 0,
      photos: uploadedPhotos,
      errors,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden: Only admins may upload gallery photographs." }, { status: 403 });
    return NextResponse.json({ error: error.message || "Failed to upload photos" }, { status: 500 });
  }
}
