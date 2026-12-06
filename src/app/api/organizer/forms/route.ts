import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { parseCustomFormSchema } from "@/lib/custom-forms";

export async function GET() {
  try {
    const user = await requireAuth();
    if (!user.isOrganizer && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Organizer access required" }, { status: 403 });
    }

    const templates = await prisma.customFormTemplate.findMany({
      where: { ownerId: user.id },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ templates });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to load form templates";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (!user.isOrganizer && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Organizer access required" }, { status: 403 });
    }

    const { name, category, fields, isDefault } = await req.json();
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Template name is required" }, { status: 400 });
    }

    const sanitizedFields = parseCustomFormSchema(
      typeof fields === "string" ? fields : JSON.stringify(fields || [])
    );
    if (sanitizedFields.length === 0) {
      return NextResponse.json({ error: "Add at least one valid field" }, { status: 400 });
    }

    const template = await prisma.customFormTemplate.create({
      data: {
        ownerId: user.id,
        name: name.trim().slice(0, 100),
        category: typeof category === "string" ? category.trim().toLowerCase() : null,
        schemaJson: JSON.stringify(sanitizedFields),
        isDefault: Boolean(isDefault),
      },
    });

    return NextResponse.json({ success: true, template });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to save template";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Template ID required" }, { status: 400 });
    }

    const existing = await prisma.customFormTemplate.findFirst({
      where: { id, ownerId: user.id },
    });
    if (!existing && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Template not found" }, { status: 404 });
    }

    await prisma.customFormTemplate.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to delete template";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 500 });
  }
}
