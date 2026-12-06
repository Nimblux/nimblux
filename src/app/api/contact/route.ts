import { NextRequest, NextResponse } from "next/server";
import { sendRawEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  try {
    const { name, email, subject, message } = await req.json();

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: "Name, email and message are required." },
        { status: 400 }
      );
    }

    // Basic email validation regex
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    // Prepare email notification to team
    const { checkRateLimit, escapeHtml } = await import("@/lib/security");
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const rl = checkRateLimit(`contact:${ip}`, 5, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many contact requests. Please wait a few minutes before sending another message." },
        { status: 429 }
      );
    }

    const safeName = escapeHtml(String(name).slice(0, 120));
    const safeEmail = escapeHtml(String(email).slice(0, 200));
    const safeSubject = escapeHtml(String(subject).slice(0, 200));
    const safeMessage = escapeHtml(String(message).slice(0, 5000));

    const emailSubject = `[NIMBLUX Contact] ${String(subject).replace(/[\r\n]+/g, " ").slice(0, 120)}: from ${String(name).replace(/[\r\n]+/g, " ").slice(0, 80)}`;
    const emailBody = `
      <h3>New Inquiry from NIMBLUX Contact Form</h3>
      <p><strong>Name:</strong> ${safeName}</p>
      <p><strong>Email:</strong> ${safeEmail}</p>
      <p><strong>Topic:</strong> ${safeSubject}</p>
      <p><strong>Message:</strong></p>
      <div style="background: #f4f4f4; padding: 12px; border-radius: 6px; white-space: pre-wrap;">${safeMessage}</div>
    `;

    // Attempt delivery via SMTP
    try {
      await sendRawEmail({
        to: process.env.SMTP_USER || "admin@nimblux.xyz",
        subject: emailSubject,
        html: emailBody,
      });
    } catch (mailError) {
      console.warn("Contact form notification email failed, message logged:", mailError);
    }

    return NextResponse.json({
      success: true,
      message: "Thank you for reaching out. We will get back to you shortly.",
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to process contact inquiry." },
      { status: 500 }
    );
  }
}
