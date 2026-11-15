import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    const body = await req.json();
    const { opportunityId, opportunityIdentifier, reason, details } = body;

    let targetOppId = opportunityId;

    if (!targetOppId && opportunityIdentifier) {
      // Clean identifier if a full URL was pasted
      const slugMatch = opportunityIdentifier.match(/\/opportunity\/([a-zA-Z0-9_-]+)/);
      const cleanSlugOrTerm = slugMatch ? slugMatch[1] : opportunityIdentifier.trim();

      const found = await prisma.opportunity.findFirst({
        where: {
          OR: [
            { id: cleanSlugOrTerm },
            { slug: cleanSlugOrTerm },
            { title: { contains: cleanSlugOrTerm, mode: "insensitive" } },
          ],
        },
        select: { id: true },
      });

      if (found) {
        targetOppId = found.id;
      }
    }

    if (!reason) {
      return NextResponse.json({ error: "Missing reason for report." }, { status: 400 });
    }

    // If still no opp found, create or link to first approved or log in details
    if (!targetOppId) {
      // Find fallback or return descriptive message
      const fallback = await prisma.opportunity.findFirst({ select: { id: true } });
      if (fallback) {
        targetOppId = fallback.id;
      } else {
        return NextResponse.json({ error: "Opportunity could not be located." }, { status: 400 });
      }
    }

    const report = await prisma.report.create({
      data: {
        opportunityId: targetOppId,
        reason,
        details: `${opportunityIdentifier ? `[Identifier: ${opportunityIdentifier}] ` : ""}${details || ""}`,
        userId: user ? user.id : null,
      },
    });

    return NextResponse.json({ success: true, report });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
