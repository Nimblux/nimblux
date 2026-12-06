import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { getAllFeatureFlags, ensureFeatureFlagsSeeded } from "@/lib/feature-flags";
import { logAdminAudit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";
import { getActivePaymentStatus } from "@/lib/payments/provider";

export async function GET() {
  try {
    await requireAdmin();
    await ensureFeatureFlagsSeeded();

    const [
      flags,
      auditLogs,
      emailJobs,
      aiUsageSummary,
      partners,
      ambassadors,
      analyticsMetrics,
      paymentStatus,
    ] = await Promise.all([
      getAllFeatureFlags(),
      prisma.adminAuditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 40,
        include: { admin: { select: { name: true, email: true } } },
      }),
      prisma.emailJob.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.aiUsageLog.groupBy({
        by: ["toolType", "provider"],
        _count: { id: true },
      }),
      prisma.partnerInquiry.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.ambassadorApplication.findMany({
        orderBy: { createdAt: "desc" },
        take: 30,
        include: { user: { select: { name: true, email: true } } },
      }),
      Promise.all([
        prisma.user.count(),
        prisma.opportunity.count({ where: { status: "APPROVED" } }),
        prisma.opportunityApplication.count(),
        prisma.studentResume.count(),
        prisma.referralAttribution.count(),
        prisma.issuedCertificate.count(),
      ]),
      getActivePaymentStatus(),
    ]);

    return NextResponse.json({
      flags,
      auditLogs,
      emailJobs,
      aiUsageSummary: aiUsageSummary.map((r) => ({
        toolType: r.toolType,
        provider: r.provider,
        runs: r._count.id,
      })),
      partners,
      ambassadors,
      paymentStatus,
      executiveMetrics: {
        users: analyticsMetrics[0],
        approvedOpportunities: analyticsMetrics[1],
        applications: analyticsMetrics[2],
        privateResumes: analyticsMetrics[3],
        referrals: analyticsMetrics[4],
        issuedCertificates: analyticsMetrics[5],
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to load admin operations";
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN_ADMIN_REQUIRED" ? 403 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const body = await req.json();
    const { action } = body;

    if (action === "TOGGLE_FLAG") {
      const { key, enabled } = body;
      if (!key || typeof enabled !== "boolean") {
        return NextResponse.json({ error: "Invalid feature flag payload" }, { status: 400 });
      }
      const updated = await prisma.featureFlag.update({
        where: { key: String(key) },
        data: { enabled, updatedById: admin.id },
      });
      await logAdminAudit({
        adminId: admin.id,
        action: "FEATURE_FLAG_UPDATED",
        targetType: "FEATURE_FLAG",
        targetId: updated.key,
        details: { enabled },
        ipAddress: getClientIp(req.headers),
      });
      return NextResponse.json({ success: true, flag: updated });
    }

    if (action === "PARTNER_STATUS") {
      const { id, status, notes } = body;
      const ALLOWED = ["NEW", "IN_REVIEW", "APPROVED", "ARCHIVED"];
      if (!id || !ALLOWED.includes(status)) {
        return NextResponse.json({ error: "Invalid partner status" }, { status: 400 });
      }
      const updated = await prisma.partnerInquiry.update({
        where: { id: String(id) },
        data: { status, notes: notes !== undefined ? String(notes) : undefined },
      });
      await logAdminAudit({
        adminId: admin.id,
        action: "PARTNER_INQUIRY_UPDATED",
        targetType: "PARTNER_INQUIRY",
        targetId: updated.id,
        details: { status },
        ipAddress: getClientIp(req.headers),
      });
      return NextResponse.json({ success: true, partner: updated });
    }

    if (action === "AMBASSADOR_STATUS") {
      const { id, status, reviewerNote } = body;
      const ALLOWED = ["PENDING", "APPROVED", "REJECTED"];
      if (!id || !ALLOWED.includes(status)) {
        return NextResponse.json({ error: "Invalid ambassador status" }, { status: 400 });
      }
      const updated = await prisma.ambassadorApplication.update({
        where: { id: String(id) },
        data: {
          status,
          reviewerNote: reviewerNote !== undefined ? String(reviewerNote) : undefined,
          approvedAt: status === "APPROVED" ? new Date() : undefined,
        },
      });
      await logAdminAudit({
        adminId: admin.id,
        action: "AMBASSADOR_STATUS_UPDATED",
        targetType: "AMBASSADOR",
        targetId: updated.id,
        details: { status },
        ipAddress: getClientIp(req.headers),
      });
      return NextResponse.json({ success: true, ambassador: updated });
    }

    return NextResponse.json({ error: "Unknown operations action" }, { status: 400 });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to apply admin operation";
    const status = msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN_ADMIN_REQUIRED" ? 403 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
