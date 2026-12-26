import { publicSiteOrigin } from "@/lib/site-origin";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { sendCertificateIssuedEmail } from "@/lib/email";

export async function POST(
  _req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    const cert = await prisma.issuedCertificate.findUnique({ where: { id: params.id } });
    if (!cert) return NextResponse.json({ error: "Certificate not found." }, { status: 404 });

    if (user.role !== "ADMIN" && cert.issuedBy !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const baseUrl = publicSiteOrigin(process.env.NEXT_PUBLIC_APP_URL);
    const verifyUrl = `${baseUrl}/certificates/verify/${cert.credentialId}`;
    const downloadUrl = `${baseUrl}/api/certificates/download/${cert.credentialId}`;

    const emailRes = await sendCertificateIssuedEmail({
      to: cert.recipientEmail,
      recipientName: cert.recipientName,
      eventName: cert.eventName,
      certificateTitle: cert.certificateTitle,
      credentialId: cert.credentialId,
      verifyUrl,
      downloadUrl,
      organizationName: cert.organizationName,
    });

    const updated = await prisma.issuedCertificate.update({
      where: { id: cert.id },
      data: {
        emailStatus: emailRes.success ? "SENT" : "FAILED",
        emailSentAt: emailRes.success ? new Date() : cert.emailSentAt,
        emailError: emailRes.success ? null : emailRes.error || "Delivery failed",
      },
    });

    await prisma.certificateAuditLog.create({
      data: {
        certificateId: cert.id,
        performedBy: user.id,
        action: emailRes.success ? "EMAIL_SENT" : "EMAIL_FAILED",
        reason: emailRes.success ? "Email resent successfully" : emailRes.error || "Email retry failed",
      },
    });

    return NextResponse.json({ success: emailRes.success, certificate: updated, error: emailRes.error });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to retry email" }, { status: 500 });
  }
}
