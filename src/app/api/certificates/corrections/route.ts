import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  try {
    const user = await requireAuth();
    const where: any = {};

    if (user.role === "ADMIN") {
      // sees all
    } else if (user.isOrganizer) {
      where.OR = [
        { requestedBy: user.id },
        { certificate: { issuedBy: user.id } },
      ];
    } else {
      where.requestedBy = user.id;
    }

    const requests = await prisma.certificateCorrectionRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        certificate: {
          select: {
            id: true,
            credentialId: true,
            recipientName: true,
            eventName: true,
            certificateTitle: true,
          },
        },
        requester: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ requests });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to fetch correction requests" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { certificateId, requestedChanges, reason } = await req.json().catch(() => ({}));

    if (!certificateId || !requestedChanges || !reason) {
      return NextResponse.json(
        { error: "certificateId, requestedChanges, and reason are required." },
        { status: 400 }
      );
    }

    const cert = await prisma.issuedCertificate.findUnique({ where: { id: certificateId } });
    if (!cert) {
      return NextResponse.json({ error: "Certificate not found." }, { status: 404 });
    }

    const isRecipient =
      cert.recipientId === user.id ||
      cert.recipientEmail.toLowerCase() === user.email.toLowerCase();

    if (!isRecipient && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: You can only request corrections for your own certificates." },
        { status: 403 }
      );
    }

    const created = await prisma.certificateCorrectionRequest.create({
      data: {
        certificateId: cert.id,
        requestedBy: user.id,
        requestedChanges: String(requestedChanges).trim(),
        reason: String(reason).trim(),
        status: "PENDING",
      },
    });

    await prisma.notification.create({
      data: {
        userId: cert.issuedBy,
        title: "Certificate Correction Request",
        message: `${user.name} requested a correction for credential ${cert.credentialId}.`,
        type: "SYSTEM",
        link: "/organizer/certificates",
      },
    }).catch(() => {});

    return NextResponse.json({ success: true, request: created });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to submit correction request" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { requestId, status, reviewNote } = await req.json().catch(() => ({}));

    if (!requestId || !["APPROVED", "REJECTED"].includes(status)) {
      return NextResponse.json(
        { error: "requestId and status ('APPROVED' or 'REJECTED') are required." },
        { status: 400 }
      );
    }

    const reqRow = await prisma.certificateCorrectionRequest.findUnique({
      where: { id: requestId },
      include: {
        certificate: { select: { id: true, credentialId: true, issuedBy: true } },
      },
    });

    if (!reqRow) {
      return NextResponse.json({ error: "Correction request not found." }, { status: 404 });
    }

    if (user.role !== "ADMIN" && reqRow.certificate.issuedBy !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updated = await prisma.certificateCorrectionRequest.update({
      where: { id: reqRow.id },
      data: {
        status,
        reviewedBy: user.id,
      },
    });

    await prisma.notification
      .create({
        data: {
          userId: reqRow.requestedBy,
          title: `Correction Request ${status}`,
          message: `Your correction request for credential ${reqRow.certificate.credentialId} was ${status.toLowerCase()}.${reviewNote ? ` Note: ${reviewNote}` : ""}`,
          type: "SYSTEM",
          link: `/certificates/verify/${reqRow.certificate.credentialId}`,
        },
      })
      .catch(() => {});

    return NextResponse.json({ success: true, request: updated });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to review correction request" }, { status: 500 });
  }
}
