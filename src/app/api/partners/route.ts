import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";
import { isSafeUrl } from "@/lib/url-safety";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`partner-inquiry:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many partnership submissions. Please try again later." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const { organizationName, contactName, contactEmail, partnershipType, website, message } = body;

    if (!organizationName || !contactName || !contactEmail || !message) {
      return NextResponse.json(
        { error: "Organization name, contact name, contact email, and message are required." },
        { status: 400 }
      );
    }

    if (website && String(website).trim() && !isSafeUrl(String(website))) {
      return NextResponse.json({ error: "Website URL must use http(s)://" }, { status: 400 });
    }

    const allowedTypes = ["HIRING", "HACKATHON", "CAMPUS", "SPONSORSHIP"];
    const normalizedType = allowedTypes.includes(String(partnershipType || "").toUpperCase())
      ? String(partnershipType).toUpperCase()
      : "HIRING";

    const inquiry = await prisma.partnerInquiry.create({
      data: {
        organizationName: String(organizationName).trim().slice(0, 160),
        contactName: String(contactName).trim().slice(0, 120),
        contactEmail: String(contactEmail).trim().toLowerCase().slice(0, 180),
        partnershipType: normalizedType,
        website: website ? String(website).trim() : null,
        message: String(message).trim().slice(0, 4000),
        status: "NEW",
      },
    });

    return NextResponse.json({
      success: true,
      inquiryId: inquiry.id,
      message: "Partnership inquiry received. Our team reviews incoming partner requests weekly.",
    });
  } catch (error) {
    console.error("Partner inquiry error:", error);
    return NextResponse.json({ error: "Failed to submit partner inquiry" }, { status: 500 });
  }
}
