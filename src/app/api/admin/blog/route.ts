import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/utils";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();

    const posts = await prisma.blogPost.findMany({
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ posts });
  } catch (error: any) {
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin();
    const body = await req.json();

    const {
      title,
      slug,
      excerpt,
      content,
      coverImage,
      category,
      tags,
      authorName,
      authorRole,
      status = "DRAFT",
      scheduledFor,
      metaTitle,
      metaDescription,
      isFeatured = false,
    } = body;

    if (!title || !content || !excerpt || !category) {
      return NextResponse.json(
        { error: "Title, excerpt, category, and content are required." },
        { status: 400 }
      );
    }

    const cleanSlug = slug && slug.trim() ? slugify(slug) : slugify(title);

    // Calculate reading time (~200 words/min)
    const wordCount = content.split(/\s+/).length;
    const readingTimeMin = Math.max(1, Math.ceil(wordCount / 200));

    const publishedAt = status === "PUBLISHED" ? new Date() : null;

    const post = await prisma.blogPost.create({
      data: {
        title,
        slug: cleanSlug,
        excerpt,
        content,
        coverImage,
        category,
        tags,
        authorName: authorName || "NIMBLUX Editorial Team",
        authorRole: authorRole || "Senior Technical Career Researcher",
        status,
        readingTimeMin,
        publishedAt,
        scheduledFor: scheduledFor ? new Date(scheduledFor) : null,
        metaTitle: metaTitle || `${title} | NIMBLUX`,
        metaDescription: metaDescription || excerpt.slice(0, 160),
        isFeatured,
      },
    });

    return NextResponse.json({ success: true, post });
  } catch (error: any) {
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
