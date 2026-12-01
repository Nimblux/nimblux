import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  try {
    await requireAdmin();
    const organizers = await prisma.user.findMany({
      where: { isOrganizer: true, status: "ACTIVE" },
      orderBy: { name: "asc" },
      take: 100,
      select: {
        id: true,
        name: true,
        email: true,
        organizationName: true,
        isVerifiedOrganizer: true,
      },
    });
    return NextResponse.json({ organizers });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: "Failed to load organizers." }, { status: 500 });
  }
}
