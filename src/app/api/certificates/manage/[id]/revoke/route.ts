import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { logAdminAudit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

export async function POST(
  req: NextRequest,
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

    const { reason } = await req.json().catch(() => ({}));
    if (!reason || typeof reason !== "string" || !reason.trim()) {
      return NextResponse.json({ error: "Revocation reason is required." }, { status: 400 });
    }

    const [updated] = await prisma.$transaction([
      prisma.issuedCertificate.update({
        where: { id: cert.id },
        data: {
          verificationStatus: "REVOKED",
          revokedReason: reason.trim(),
        },
      }),
      prisma.certificateAuditLog.create({
        data: {
          certificateId: cert.id,
          performedBy: user.id,
          action: "REVOKED",
          previousVersion: JSON.stringify({ verificationStatus: cert.verificationStatus }),
          newVersion: JSON.stringify({ verificationStatus: "REVOKED", revokedReason: reason.trim() }),
          reason: reason.trim(),
        },
      }),
    ]);

    if (user.role === "ADMIN") {
      await logAdminAudit({
        adminId: user.id,
        action: "REVOKE_CERTIFICATE",
        targetType: "CERTIFICATE",
        targetId: cert.id,
        details: { credentialId: cert.credentialId, reason: reason.trim() },
        ipAddress: getClientIp(req.headers),
      });
    }

    return NextResponse.json({ success: true, certificate: updated });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to revoke certificate" }, { status: 500 });
  }
}
