import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim();
    const category = searchParams.get("category")?.toUpperCase();
    const featured = searchParams.get("featured");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const pageSize = Math.min(30, Math.max(1, parseInt(searchParams.get("limit") || "12", 10) || 12));

    const where: any = {
      isPublished: true,
      isArchived: false,
    };

    if (category && category !== "ALL") {
      where.category = category;
    }

    if (featured === "true") {
      where.isFeatured = true;
    }

    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { location: { contains: q, mode: "insensitive" } },
      ];
    }

    const [albums, totalCount, recentPhotos] = await Promise.all([
      prisma.galleryAlbum.findMany({
        where,
        orderBy: [{ isFeatured: "desc" }, { eventDate: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          _count: { select: { photos: true } },
          photos: {
            orderBy: { displayOrder: "asc" },
            take: 1,
            select: { thumbnailUrl: true },
          },
        },
      }),
      prisma.galleryAlbum.count({ where }),
      prisma.galleryPhoto.findMany({
        where: { album: { isPublished: true, isArchived: false } },
        orderBy: { createdAt: "desc" },
        take: 12,
        include: {
          album: { select: { title: true, slug: true, allowDownloads: true } },
        },
      }),
    ]);

    return NextResponse.json({
      albums: albums.map((a) => ({
        ...a,
        coverImage: a.coverImage || a.photos[0]?.thumbnailUrl || null,
        photoCount: a._count.photos,
      })),
      recentPhotos,
      totalCount,
      page,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to load gallery albums." },
      { status: 500 }
    );
  }
}
