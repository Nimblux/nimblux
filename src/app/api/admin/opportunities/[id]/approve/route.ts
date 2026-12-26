import { revalidateOpportunityCaches } from "@/lib/revalidate-public";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function POST(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const admin = await requireAdmin();
    const { id } = params;

    const opportunity = await prisma.opportunity.findUnique({
      where: { id },
    });

    if (!opportunity) {
      return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
    }

    const updated = await prisma.opportunity.update({
      where: { id },
      data: {
        status: "APPROVED",
        approvedById: admin.id,
        rejectionReason: null,
        verified: true,
        lastVerifiedAt: new Date(),
      },
    });

    // Send notification to submitting user
    await prisma.notification.create({
      data: {
        userId: opportunity.createdById,
        title: "Opportunity Approved! 🚀",
        message: `Great news! Your opportunity "${opportunity.title}" has been approved and published on NIMBLUX.`,
        type: "APPROVAL",
        link: `/opportunity/${opportunity.slug}`,
      },
    });

    const { logAdminAudit } = await import("@/lib/security");
    const { getClientIp } = await import("@/lib/otp");
    await logAdminAudit({
      adminId: admin.id,
      action: "OPPORTUNITY_APPROVED",
      targetType: "OPPORTUNITY",
      targetId: id,
      details: { title: opportunity.title },
      ipAddress: getClientIp(req.headers),
    });

    revalidateOpportunityCaches(updated.category);
    return NextResponse.json({
      success: true,
      opportunity: updated,
      message: "Opportunity approved and published successfully.",
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
