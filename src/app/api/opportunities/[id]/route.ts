import { revalidateOpportunityCaches } from "@/lib/revalidate-public";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { registrationFeeInput } from "@/lib/opportunity-fees";
import { getCurrentUser } from "@/lib/auth";
import { inferCompensationType, inferFeeType } from "@/lib/compensation";
import {
  listingMediaUpdateError,
  normalizeListingMediaValue,
} from "@/lib/opportunity-media";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const currentUser = await getCurrentUser();

    // Lookup by ID or by slug
    const opportunity = await prisma.opportunity.findFirst({
      where: {
        OR: [{ id }, { slug: id }],
      },
      include: {
        createdBy: {
          select: { id: true, name: true, profileImage: true, college: true },
        },
      },
    });

    if (!opportunity) {
      return NextResponse.json(
        { error: "Opportunity not found" },
        { status: 404 }
      );
    }

    const canViewUnpublished =
      currentUser &&
      (currentUser.role === "ADMIN" || currentUser.id === opportunity.createdById);

    if (opportunity.status !== "APPROVED" && !canViewUnpublished) {
      return NextResponse.json(
        { error: "Opportunity not found" },
        { status: 404 }
      );
    }

    // Increment view count in background
    await prisma.opportunity.update({
      where: { id: opportunity.id },
      data: { viewsCount: { increment: 1 } },
    });

    let isBookmarked = false;
    if (currentUser) {
      const bookmark = await prisma.bookmark.findUnique({
        where: {
          userId_opportunityId: {
            userId: currentUser.id,
            opportunityId: opportunity.id,
          },
        },
      });
      isBookmarked = Boolean(bookmark);
    }

    // Also get related opportunities in same category
    const related = await prisma.opportunity.findMany({
      where: {
        category: opportunity.category,
        status: "APPROVED",
        id: { not: opportunity.id },
      },
      take: 3,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      opportunity: {
        ...opportunity,
        isBookmarked,
      },
      related,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch opportunity." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = params;
    const existing = await prisma.opportunity.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    // Only owner or admin can edit
    if (existing.createdById !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    if (body.registrationFee !== undefined && body.registrationFee !== null &&
        (typeof body.registrationFee !== "string" || body.registrationFee.length > 160)) {
      return NextResponse.json({ error: "Entry fee must be a short text value." }, { status: 400 });
    }

    const mediaError = listingMediaUpdateError({
      logo: body.logo,
      banner: body.banner,
    });
    if (mediaError) {
      return NextResponse.json({ error: mediaError }, { status: 400 });
    }

    if (body.applicationUrl !== undefined && body.applicationUrl !== null && String(body.applicationUrl).trim()) {
      const { isSafeUrl } = await import("@/lib/url-safety");
      if (!isSafeUrl(String(body.applicationUrl))) {
        return NextResponse.json({ error: "Application URL must use http(s) or relative / path" }, { status: 400 });
      }
    }

    // If a regular user updates a rejected listing, set it back to PENDING for re-review!
    let statusUpdate = existing.status;
    if (user.role !== "ADMIN" && existing.status === "REJECTED") {
      statusUpdate = "PENDING";
    }

    const updated = await prisma.opportunity.update({
      where: { id },
      data: {
        title: body.title !== undefined ? body.title : existing.title,
        description: body.description !== undefined ? body.description : existing.description,
        category: body.category !== undefined ? body.category.toLowerCase() : existing.category,
        organization: body.organization !== undefined ? body.organization : existing.organization,
        ...(body.logo !== undefined
          ? { logo: normalizeListingMediaValue(body.logo) }
          : {}),
        ...(body.banner !== undefined
          ? { banner: normalizeListingMediaValue(body.banner) }
          : {}),
        location: body.location !== undefined ? body.location : existing.location,
        mode: body.mode !== undefined ? body.mode.toUpperCase() : existing.mode,
        eligibility: body.eligibility !== undefined ? body.eligibility : existing.eligibility,
        skills: body.skills !== undefined ? body.skills : existing.skills,
        ...(body.registrationFee !== undefined ? { ...registrationFeeInput(body.registrationFee), price: null } : {}),
        stipend: body.stipend !== undefined ? body.stipend : existing.stipend,
        salary: body.salary !== undefined ? body.salary : existing.salary,
        compensationType: inferCompensationType({
          stipend: body.stipend !== undefined ? body.stipend : existing.stipend,
          salary: body.salary !== undefined ? body.salary : existing.salary,
          hasPrizePool: body.hasPrizePool !== undefined ? Boolean(body.hasPrizePool) : existing.hasPrizePool,
          category: body.category !== undefined ? body.category.toLowerCase() : existing.category,
          opportunityType: existing.opportunityType,
        }),
        feeType: inferFeeType({
          category: body.category !== undefined ? body.category.toLowerCase() : existing.category,
          opportunityType: existing.opportunityType,
          description: body.description !== undefined ? body.description : existing.description,
          isExternal: existing.isExternal,
          registrationFee: body.registrationFee !== undefined ? body.registrationFee : existing.registrationFee,
          isPaid: body.registrationFee !== undefined ? registrationFeeInput(body.registrationFee).isPaid : existing.isPaid,
          stipend: body.stipend !== undefined ? body.stipend : existing.stipend,
          salary: body.salary !== undefined ? body.salary : existing.salary,
          hasPrizePool: body.hasPrizePool !== undefined ? Boolean(body.hasPrizePool) : existing.hasPrizePool,
        }),
        applicationUrl: body.applicationUrl !== undefined ? body.applicationUrl : existing.applicationUrl,
        deadline: body.deadline ? new Date(body.deadline) : existing.deadline,
        hasPrizePool: body.hasPrizePool !== undefined ? Boolean(body.hasPrizePool) : existing.hasPrizePool,
        totalPrizePool: body.totalPrizePool !== undefined ? body.totalPrizePool : existing.totalPrizePool,
        prizeCurrency: body.prizeCurrency !== undefined ? body.prizeCurrency : existing.prizeCurrency,
        prize1st: body.prize1st !== undefined ? body.prize1st : existing.prize1st,
        prize2nd: body.prize2nd !== undefined ? body.prize2nd : existing.prize2nd,
        prize3rd: body.prize3rd !== undefined ? body.prize3rd : existing.prize3rd,
        prizeSpecial: body.prizeSpecial !== undefined ? body.prizeSpecial : existing.prizeSpecial,
        prizeDetails: body.prizeDetails !== undefined ? body.prizeDetails : existing.prizeDetails,
        status: statusUpdate,
        rejectionReason: statusUpdate === "PENDING" ? null : existing.rejectionReason,
      },
    });

    revalidateOpportunityCaches(updated.category);
    return NextResponse.json({ success: true, opportunity: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = params;
    const existing = await prisma.opportunity.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (existing.createdById !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.opportunity.delete({ where: { id } });

    revalidateOpportunityCaches(existing.category);
    return NextResponse.json({ success: true, message: "Opportunity deleted" });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
