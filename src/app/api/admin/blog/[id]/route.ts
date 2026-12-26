import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/utils";

export async function PATCH(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    await requireAdmin();
    const { id } = params;
    const body = await req.json();

    const existing = await prisma.blogPost.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    const data: any = { ...body };

    if (body.slug) {
      data.slug = slugify(body.slug);
    }

    if (body.content) {
      const wordCount = body.content.split(/\s+/).length;
      data.readingTimeMin = Math.max(1, Math.ceil(wordCount / 200));
    }

    if (body.status === "PUBLISHED" && !existing.publishedAt) {
      data.publishedAt = new Date();
    }

    if (body.scheduledFor) {
      data.scheduledFor = new Date(body.scheduledFor);
    }

    const updated = await prisma.blogPost.update({
      where: { id },
      data,
    });

    return NextResponse.json({ success: true, post: updated });
  } catch (error: any) {
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    await requireAdmin();
    const { id } = params;

    await prisma.blogPost.delete({ where: { id } });
    return NextResponse.json({ success: true, message: "Article deleted." });
  } catch (error: any) {
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
