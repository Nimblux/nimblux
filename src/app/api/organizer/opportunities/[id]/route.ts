import { revalidateOpportunityCaches } from "@/lib/revalidate-public";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { isUsableImageUrl, optionalListingImageError, requiredListingMediaError } from "@/lib/opportunity-media";

export async function GET(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();

    const opportunity = await prisma.opportunity.findUnique({
      where: { id: params.id },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
        _count: {
          select: {
            applications: true,
            registrations: true,
            announcements: true,
            certificates: true,
            bookmarks: true,
          },
        },
      },
    });

    if (!opportunity) {
      return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
    }

    if (opportunity.createdById !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Not organizer" }, { status: 403 });
    }

    return NextResponse.json({ opportunity });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to fetch opportunity" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();

    const opportunity = await prisma.opportunity.findUnique({
      where: { id: params.id },
    });

    if (!opportunity) {
      return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
    }

    if (opportunity.createdById !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: Not organizer" }, { status: 403 });
    }

    const body = await req.json();
    const mediaError = body.logo !== undefined
      ? requiredListingMediaError({ logo: body.logo, banner: body.banner })
      : optionalListingImageError(body.banner, "Opportunity banner");
    if (mediaError) return NextResponse.json({ error: mediaError }, { status: 400 });

    // Prevent privilege escalation or moderation bypass: organizers cannot self-approve, verify, or feature
    const nextStatus =
      user.role === "ADMIN" && typeof body.status === "string"
        ? body.status
        : opportunity.status === "REJECTED"
        ? "PENDING"
        : opportunity.status;

    const updated = await prisma.opportunity.update({
      where: { id: params.id },
      data: {
        title: typeof body.title === "string" ? body.title.trim() : undefined,
        description: typeof body.description === "string" ? body.description : undefined,
        category: typeof body.category === "string" ? body.category.toLowerCase().trim() : undefined,
        opportunityType: typeof body.opportunityType === "string" ? body.opportunityType.toUpperCase().trim() : undefined,
        organization: typeof body.organization === "string" ? body.organization.trim() : undefined,
        logo: body.logo !== undefined ? (isUsableImageUrl(body.logo) ? body.logo.trim() : null) : undefined,
        banner: body.banner !== undefined ? (isUsableImageUrl(body.banner) ? body.banner.trim() : null) : undefined,
        location: typeof body.location === "string" ? body.location.trim() : undefined,
        mode: typeof body.mode === "string" ? body.mode.toUpperCase().trim() : undefined,
        eligibility: body.eligibility !== undefined ? (body.eligibility?.trim() || null) : undefined,
        skills: body.skills !== undefined ? (body.skills?.trim() || null) : undefined,
        stipend: body.stipend !== undefined ? (body.stipend?.trim() || null) : undefined,
        salary: body.salary !== undefined ? (body.salary?.trim() || null) : undefined,
        registrationFee: body.registrationFee !== undefined ? (body.registrationFee?.trim() || "Free") : undefined,
        isPaid: body.isPaid !== undefined ? Boolean(body.isPaid) : undefined,
        isExternal: body.isExternal !== undefined ? Boolean(body.isExternal) : undefined,
        externalUrl: body.externalUrl !== undefined ? (body.externalUrl?.trim() || null) : undefined,
        applicationUrl: typeof body.applicationUrl === "string" ? body.applicationUrl.trim() : undefined,
        department: body.department !== undefined ? (body.department?.trim() || null) : undefined,
        duration: body.duration !== undefined ? (body.duration?.trim() || null) : undefined,
        experienceLevel: typeof body.experienceLevel === "string" ? body.experienceLevel.trim() : undefined,
        educationLevel: typeof body.educationLevel === "string" ? body.educationLevel.trim() : undefined,
        responsibilities: body.responsibilities !== undefined ? (body.responsibilities?.trim() || null) : undefined,
        requirements: body.requirements !== undefined ? (body.requirements?.trim() || null) : undefined,
        benefits: body.benefits !== undefined ? (body.benefits?.trim() || null) : undefined,
        instructor: body.instructor !== undefined ? (body.instructor?.trim() || null) : undefined,
        curriculum: body.curriculum !== undefined ? (body.curriculum?.trim() || null) : undefined,
        capacity: body.capacity !== undefined ? (body.capacity ? parseInt(String(body.capacity), 10) : null) : undefined,
        price: body.price !== undefined ? (body.price?.trim() || null) : undefined,
        currency: typeof body.currency === "string" ? body.currency.trim() : undefined,
        venue: body.venue !== undefined ? (body.venue?.trim() || null) : undefined,
        meetingUrl: body.meetingUrl !== undefined ? (body.meetingUrl?.trim() || null) : undefined,
        agenda: body.agenda !== undefined ? (body.agenda?.trim() || null) : undefined,
        faq: body.faq !== undefined ? (body.faq?.trim() || null) : undefined,
        rules: body.rules !== undefined ? (body.rules?.trim() || null) : undefined,
        customQuestions: body.customQuestions !== undefined
          ? (typeof body.customQuestions === "string" ? body.customQuestions : JSON.stringify(body.customQuestions))
          : undefined,
        customFormSchema: body.customFormSchema !== undefined
          ? (typeof body.customFormSchema === "string" ? body.customFormSchema : JSON.stringify(body.customFormSchema))
          : undefined,
        decisionDate: body.decisionDate ? new Date(body.decisionDate) : body.decisionDate === null ? null : undefined,
        selectionProcess: body.selectionProcess !== undefined ? (body.selectionProcess?.trim() || null) : undefined,
        applicationInstructions: body.applicationInstructions !== undefined ? (body.applicationInstructions?.trim() || null) : undefined,
        officialSourceUrl: body.officialSourceUrl !== undefined ? (body.officialSourceUrl?.trim() || null) : undefined,
        teamParticipation: typeof body.teamParticipation === "string" ? body.teamParticipation : undefined,
        teamMin: body.teamMin !== undefined ? (body.teamMin ? parseInt(String(body.teamMin), 10) : null) : undefined,
        teamMax: body.teamMax !== undefined ? (body.teamMax ? parseInt(String(body.teamMax), 10) : null) : undefined,
        hasPrizePool: body.hasPrizePool !== undefined ? Boolean(body.hasPrizePool) : undefined,
        totalPrizePool: body.totalPrizePool !== undefined ? (body.totalPrizePool?.trim() || null) : undefined,
        prizeCurrency: typeof body.prizeCurrency === "string" ? body.prizeCurrency.trim() : undefined,
        prize1st: body.prize1st !== undefined ? (body.prize1st?.trim() || null) : undefined,
        prize2nd: body.prize2nd !== undefined ? (body.prize2nd?.trim() || null) : undefined,
        prize3rd: body.prize3rd !== undefined ? (body.prize3rd?.trim() || null) : undefined,
        prizeSpecial: body.prizeSpecial !== undefined ? (body.prizeSpecial?.trim() || null) : undefined,
        prizeDetails: body.prizeDetails !== undefined ? (body.prizeDetails?.trim() || null) : undefined,
        sourceName: body.sourceName !== undefined ? (body.sourceName?.trim() || null) : undefined,
        deadline: body.deadline ? new Date(body.deadline) : undefined,
        startDate: body.startDate ? new Date(body.startDate) : undefined,
        endDate: body.endDate ? new Date(body.endDate) : undefined,
        status: nextStatus,
        rejectionReason: nextStatus === "PENDING" ? null : undefined,
      },
    });

    revalidateOpportunityCaches(updated.category);
    return NextResponse.json({
      success: true,
      opportunity: updated,
      message: "Opportunity updated successfully.",
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to update opportunity" },
      { status: 500 }
    );
  }
}
