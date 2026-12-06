import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

const ALLOWED_EVENTS = new Set([
  "OPPORTUNITY_VIEW",
  "SEARCH",
  "FILTER",
  "APPLY_CLICK",
  "SAVE_OPPORTUNITY",
  "CALENDAR_SAVE",
  "RETURNING_VISIT",
  "SIGNUP",
  "GALLERY_VIEW",
  "CERT_VERIFY",
  "CERT_DOWNLOAD",
  "NEWSLETTER_SUB",
  "PAGE_VIEW",
]);

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rate = checkRateLimit(`analytics:${ip}`, 120, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ ok: false }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const eventType = typeof body.eventType === "string" ? body.eventType.toUpperCase() : "";
    if (!ALLOWED_EVENTS.has(eventType)) {
      return NextResponse.json({ error: "Invalid event type" }, { status: 400 });
    }

    const user = await getCurrentUser().catch(() => null);

    const cleanMetadata =
      body.metadata && typeof body.metadata === "object"
        ? Object.fromEntries(
            Object.entries(body.metadata).filter(
              ([k]) => !/resume|cv|text|email|phone|mobile|password|token|secret|address/i.test(k)
            )
          )
        : null;

    await prisma.analyticsEvent.create({
      data: {
        eventType,
        entityType: typeof body.entityType === "string" ? body.entityType.slice(0, 50) : null,
        entityId: typeof body.entityId === "string" ? body.entityId.slice(0, 100) : null,
        userId: user?.id || null,
        utmSource: typeof body.utmSource === "string" ? body.utmSource.slice(0, 100) : null,
        utmMedium: typeof body.utmMedium === "string" ? body.utmMedium.slice(0, 100) : null,
        utmCampaign: typeof body.utmCampaign === "string" ? body.utmCampaign.slice(0, 100) : null,
        metadata: cleanMetadata ? JSON.stringify(cleanMetadata).slice(0, 1000) : null,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
