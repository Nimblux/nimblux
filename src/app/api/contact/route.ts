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
    const emailSubject = `[NIMBLUX Contact] ${subject}: from ${name}`;
    const emailBody = `
      <h3>New Inquiry from NIMBLUX Contact Form</h3>
      <p><strong>Name:</strong> ${name}</p>
      <p><strong>Email:</strong> ${email}</p>
      <p><strong>Topic:</strong> ${subject}</p>
      <p><strong>Message:</strong></p>
      <div style="background: #f4f4f4; padding: 12px; border-radius: 6px; white-space: pre-wrap;">${message}</div>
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
