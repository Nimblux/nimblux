import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const { albumId, orderedPhotoIds } = await req.json().catch(() => ({}));

    if (!albumId || !Array.isArray(orderedPhotoIds)) {
      return NextResponse.json({ error: "albumId and orderedPhotoIds are required." }, { status: 400 });
    }

    await prisma.$transaction(
      orderedPhotoIds.map((photoId: string, idx: number) =>
        prisma.galleryPhoto.updateMany({
          where: { id: photoId, albumId },
          data: { displayOrder: idx },
        })
      )
    );

    revalidatePath("/gallery");

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message || "Failed to reorder photos" }, { status: 500 });
  }
}
