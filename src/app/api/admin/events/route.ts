import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/utils";

export async function GET() {
  try {
    await requireAdmin();
    const events = await prisma.event.findMany({
      orderBy: { eventDate: "asc" },
    });
    return NextResponse.json({ events });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const { title, description, banner, eventDate, location, mode, registrationUrl, organizer, isFeatured } = body;

    if (!title || !description || !eventDate || !registrationUrl) {
      return NextResponse.json({ error: "Missing required event fields" }, { status: 400 });
    }

    const { isSafeUrl } = await import("@/lib/url-safety");
    if (!isSafeUrl(registrationUrl)) {
      return NextResponse.json({ error: "Registration URL must be a valid http(s) or relative URL" }, { status: 400 });
    }
    if (banner && !isSafeUrl(banner)) {
      return NextResponse.json({ error: "Banner URL must be a valid http(s) or relative URL" }, { status: 400 });
    }

    let baseSlug = slugify(title);
    let uniqueSlug = baseSlug;
    let count = 1;
    while (await prisma.event.findUnique({ where: { slug: uniqueSlug } })) {
      uniqueSlug = `${baseSlug}-${count++}`;
    }

    const event = await prisma.event.create({
      data: {
        title: title.trim(),
        slug: uniqueSlug,
        description: description.trim(),
        banner: banner?.trim() || null,
        eventDate: new Date(eventDate),
        location: location?.trim() || "Virtual",
        mode: (mode || "REMOTE").toUpperCase(),
        registrationUrl: registrationUrl.trim(),
        organizer: organizer?.trim() || "NIMBLUX",
        isFeatured: Boolean(isFeatured),
      },
    });

    const { logAdminAudit } = await import("@/lib/security");
    const { getClientIp } = await import("@/lib/otp");
    await logAdminAudit({
      adminId: admin.id,
      action: "EVENT_CREATED",
      targetType: "EVENT",
      targetId: event.id,
      details: { title: event.title },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ success: true, event });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const { searchParams } = new URL(req.url);
    const eventId = searchParams.get("eventId");

    if (!eventId) {
      return NextResponse.json({ error: "Event ID required" }, { status: 400 });
    }

    await prisma.event.delete({ where: { id: eventId } });
    const { logAdminAudit } = await import("@/lib/security");
    const { getClientIp } = await import("@/lib/otp");
    await logAdminAudit({
      adminId: admin.id,
      action: "EVENT_DELETED",
      targetType: "EVENT",
      targetId: eventId,
      ipAddress: getClientIp(req.headers),
    });
    return NextResponse.json({ success: true, message: "Event deleted" });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
