import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    // Include bookmark IDs here so the client does not need a second
    // /api/bookmarks?idsOnly=1 function call on every page load.
    let bookmarkedOpportunityIds: string[] = [];
    if (user) {
      const ids = await prisma.bookmark.findMany({
        where: { userId: user.id },
        select: { opportunityId: true },
      });
      bookmarkedOpportunityIds = ids.map((b: { opportunityId: string }) => b.opportunityId);
    }
    return NextResponse.json(
      { user, bookmarkedOpportunityIds },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json(
      { user: null, bookmarkedOpportunityIds: [] },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
