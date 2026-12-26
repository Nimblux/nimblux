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

    const opp = await prisma.opportunity.findUnique({ where: { id } });
    if (!opp) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const updated = await prisma.opportunity.update({
      where: { id },
      data: { featured: !opp.featured },
    });

    const { logAdminAudit } = await import("@/lib/security");
    const { getClientIp } = await import("@/lib/otp");
    await logAdminAudit({
      adminId: admin.id,
      action: updated.featured ? "OPPORTUNITY_FEATURED" : "OPPORTUNITY_UNFEATURED",
      targetType: "OPPORTUNITY",
      targetId: id,
      details: { featured: updated.featured, title: opp.title },
      ipAddress: getClientIp(req.headers),
    });

    revalidateOpportunityCaches(updated.category);
    return NextResponse.json({ success: true, featured: updated.featured });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
