import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendNewsletterConfirmationEmail } from "@/lib/email";
import crypto from "crypto";

export async function POST(req: NextRequest) {
  try {
    const { email, categories, consentGiven } = await req.json();

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { error: "A valid email address is required." },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    if (!consentGiven) {
      return NextResponse.json(
        { error: "Please accept the subscription consent to receive opportunity digests." },
        { status: 400 }
      );
    }

    const categoryList = Array.isArray(categories) && categories.length > 0
      ? categories.join(",")
      : "internships,hackathons,scholarships,courses,campus-opportunities,jobs";

    const ipAddress = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
    const userAgent = req.headers.get("user-agent");

    // Check existing subscriber
    const existing = await prisma.newsletterSubscriber.findUnique({
      where: { email: cleanEmail },
    });

    if (existing && existing.status === "CONFIRMED") {
      return NextResponse.json({
        success: true,
        alreadySubscribed: true,
        message: "You are already actively subscribed to NIMBLUX Opportunity Digests!",
      });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const baseUrl = "https://www.nimblux.xyz";
    const confirmUrl = `${baseUrl}/api/newsletter/confirm?token=${token}`;

    if (existing) {
      await prisma.newsletterSubscriber.update({
        where: { id: existing.id },
        data: {
          token,
          categories: categoryList,
          status: "PENDING",
          consentGiven: true,
          ipAddress: ipAddress || existing.ipAddress,
          userAgent: userAgent || existing.userAgent,
          updatedAt: new Date(),
        },
      });
    } else {
      await prisma.newsletterSubscriber.create({
        data: {
          email: cleanEmail,
          token,
          categories: categoryList,
          status: "PENDING",
          consentGiven: true,
          ipAddress,
          userAgent,
        },
      });
    }

    // Deliver double opt-in confirmation email
    try {
      await sendNewsletterConfirmationEmail(cleanEmail, confirmUrl);
    } catch (mailErr) {
      console.warn("Failed to deliver confirmation email:", mailErr);
    }

    return NextResponse.json({
      success: true,
      message: "Please check your inbox to confirm your subscription!",
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to process newsletter subscription." },
      { status: 500 }
    );
  }
}
