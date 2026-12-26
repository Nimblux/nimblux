import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  { params: routeParams }: { params: Promise<{ slug: string }> }
) {
  const params = await routeParams;
  try {
    const album = await prisma.galleryAlbum.findFirst({
      where: {
        OR: [{ slug: params.slug }, { id: params.slug }],
        isPublished: true,
        isArchived: false,
      },
      include: {
        hackathon: { select: { id: true, title: true, slug: true } },
        photos: {
          orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
        },
      },
    });

    if (!album) {
      return NextResponse.json({ error: "Album not found." }, { status: 404 });
    }

    await prisma.galleryAlbum.update({
      where: { id: album.id },
      data: { viewsCount: { increment: 1 } },
    }).catch(() => {});

    return NextResponse.json({ album });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to load album." },
      { status: 500 }
    );
  }
}
