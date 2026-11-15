import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");
    const q = searchParams.get("q");
    const tag = searchParams.get("tag");

    const where: any = {
      status: "PUBLISHED",
      publishedAt: { lte: new Date() },
    };

    if (category && category !== "all") {
      where.category = category.toLowerCase();
    }

    if (tag) {
      where.tags = { contains: tag, mode: "insensitive" };
    }

    if (q && q.trim()) {
      const term = q.trim().toLowerCase();
      where.OR = [
        { title: { contains: term, mode: "insensitive" } },
        { excerpt: { contains: term, mode: "insensitive" } },
        { content: { contains: term, mode: "insensitive" } },
      ];
    }

    const posts = await prisma.blogPost.findMany({
      where,
      orderBy: { publishedAt: "desc" },
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        coverImage: true,
        category: true,
        tags: true,
        authorName: true,
        authorRole: true,
        readingTimeMin: true,
        publishedAt: true,
        createdAt: true,
        isFeatured: true,
      },
    });

    return NextResponse.json({ posts });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch blog posts." },
      { status: 500 }
    );
  }
}
