import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const q = searchParams.get("q")?.trim();
    const hackathonId = searchParams.get("hackathonId");

    const where: any = {};
    if (user.role !== "ADMIN") {
      where.issuedBy = user.id;
    }

    if (status && status !== "ALL") {
      where.verificationStatus = status.toUpperCase();
    }

    if (hackathonId) {
      where.hackathonId = hackathonId;
    }

    if (q) {
      where.OR = [
        { credentialId: { contains: q, mode: "insensitive" } },
        { recipientName: { contains: q, mode: "insensitive" } },
        { recipientEmail: { contains: q, mode: "insensitive" } },
        { eventName: { contains: q, mode: "insensitive" } },
      ];
    }

    const [certificates, batches] = await Promise.all([
      prisma.issuedCertificate.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 150,
        include: {
          template: { select: { id: true, name: true } },
          auditLogs: {
            orderBy: { createdAt: "desc" },
            take: 10,
            include: { performer: { select: { id: true, name: true } } },
          },
        },
      }),
      prisma.certificateBatch.findMany({
        where: user.role === "ADMIN" ? {} : { createdBy: user.id },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    return NextResponse.json({ certificates, batches });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Failed to load issued certificates" }, { status: 500 });
  }
}
