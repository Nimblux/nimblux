import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { isProjectLink } from "@/lib/project-links";

export async function GET() {
  try {
    const projects = await prisma.studentProject.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ featured: "desc" }, { upvotes: "desc" }, { createdAt: "desc" }],
      take: 40,
      include: {
        user: {
          select: { id: true, name: true, college: true, profileImage: true },
        },
      },
    });
    return NextResponse.json({ projects });
  } catch (error) {
    console.error("Showcase GET error:", error);
    return NextResponse.json({ error: "Failed to load showcase" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const { title, tagline, description, techStack, repoUrl, demoUrl, hackathonName } = body;

    if ([title, tagline, description, techStack].some(v => typeof v !== "string" || !v.trim())) {
      return NextResponse.json(
        { error: "Title, tagline, description, and tech stack are required." },
        { status: 400 }
      );
    }

    for (const [label, url] of [
      ["Repository URL", repoUrl],
      ["Demo URL", demoUrl],
    ] as Array<[string, string | undefined]>) {
      if (url && !isProjectLink(url)) {
        return NextResponse.json({ error: `Invalid ${label}. Must use http(s)://` }, { status: 400 });
      }
    }

    const base = slugify(String(title)) || "project";
    let uniqueSlug = base;
    let count = 1;
    while (await prisma.studentProject.findUnique({ where: { slug: uniqueSlug } })) {
      uniqueSlug = `${base}-${count++}`;
    }

    const project = await prisma.studentProject.create({
      data: {
        userId: user.id,
        title: String(title).trim().slice(0, 140),
        slug: uniqueSlug,
        tagline: String(tagline).trim().slice(0, 220),
        description: String(description).trim().slice(0, 4000),
        techStack: String(techStack).trim().slice(0, 250),
        repoUrl: repoUrl ? String(repoUrl).trim() : null,
        demoUrl: demoUrl ? String(demoUrl).trim() : null,
        hackathonName: hackathonName ? String(hackathonName).trim().slice(0, 120) : null,
        status: "PUBLISHED",
      },
    });

    return NextResponse.json({ success: true, project });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to publish project";
    return NextResponse.json({ error: msg === "UNAUTHORIZED" ? "Please sign in to publish." : "Could not publish project." }, { status: msg === "UNAUTHORIZED" ? 401 : 500 });
  }
}
