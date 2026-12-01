import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { albumCreateSchema } from "@/lib/gallery/validation";
import { logAdminAudit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

export async function GET() {
  try {
    await requireAdmin();

    const albums = await prisma.galleryAlbum.findMany({
      orderBy: [{ createdAt: "desc" }],
      include: {
        hackathon: { select: { id: true, title: true, slug: true } },
        photos: {
          orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
        },
        _count: { select: { photos: true } },
      },
    });

    return NextResponse.json({ albums });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 });
    return NextResponse.json({ error: error.message || "Failed to load gallery albums" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const raw = await req.json().catch(() => ({}));
    const parsed = albumCreateSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid album data." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const baseSlug = slugify(data.slug || data.title);
    let uniqueSlug = baseSlug || `album-${Date.now()}`;
    let idx = 1;
    while (await prisma.galleryAlbum.findUnique({ where: { slug: uniqueSlug } })) {
      uniqueSlug = `${baseSlug}-${idx++}`;
    }

    const album = await prisma.galleryAlbum.create({
      data: {
        title: data.title,
        slug: uniqueSlug,
        description: data.description || null,
        category: data.category,
        eventId: data.eventId || null,
        hackathonId: data.hackathonId || null,
        eventDate: data.eventDate ? new Date(data.eventDate) : null,
        location: data.location || null,
        coverImage: data.coverImage || null,
        isPublished: data.isPublished,
        isFeatured: data.isFeatured,
        allowDownloads: data.allowDownloads,
        createdBy: admin.id,
      },
      include: { photos: true, _count: { select: { photos: true } } },
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "CREATE_GALLERY_ALBUM",
      targetType: "GALLERY_ALBUM",
      targetId: album.id,
      details: { title: album.title, slug: album.slug },
      ipAddress: getClientIp(req.headers),
    });

    revalidatePath("/gallery");
    revalidatePath(`/gallery/${album.slug}`);
    revalidatePath("/");

    return NextResponse.json({ success: true, album });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 });
    return NextResponse.json({ error: error.message || "Failed to create album" }, { status: 500 });
  }
}
