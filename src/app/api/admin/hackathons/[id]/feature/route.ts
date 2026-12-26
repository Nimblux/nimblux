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

    const hackathon = await prisma.hackathon.findUnique({
      where: { id: params.id },
    });

    if (!hackathon) {
      return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });
    }

    const updated = await prisma.hackathon.update({
      where: { id: params.id },
      data: {
        featured: !hackathon.featured,
      },
    });

    const { logAdminAudit } = await import("@/lib/security");
    const { getClientIp } = await import("@/lib/otp");
    await logAdminAudit({
      adminId: admin.id,
      action: updated.featured ? "HACKATHON_FEATURED" : "HACKATHON_UNFEATURED",
      targetType: "HACKATHON",
      targetId: hackathon.id,
      details: { featured: updated.featured, title: hackathon.title },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({
      success: true,
      featured: updated.featured,
      message: `Hackathon ${updated.featured ? "featured" : "unfeatured"} successfully.`,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: error.message || "Failed to toggle featured status." },
      { status: 500 }
    );
  }
}
