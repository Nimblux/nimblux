import { registrationFeeInput } from "@/lib/opportunity-fees";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { AI_QUIZ_SLUG, QUIZ_START, QUIZ_END, REGISTRATION_CLOSE } from "@/lib/ai-quiz";
import { isSafeUrl } from "@/lib/security";
import { inferCompensationType, inferFeeType } from "@/lib/compensation";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q");
    const category = searchParams.get("category");
    const type = searchParams.get("type");
    const mode = searchParams.get("mode");
    const paid = searchParams.get("paid");
    const comp = searchParams.get("comp");
    const fee = searchParams.get("fee");
    const skills = searchParams.get("skills");
    const location = searchParams.get("location");
    const experience = searchParams.get("experience");
    const education = searchParams.get("education");
    const deadline = searchParams.get("deadline");
    const verified = searchParams.get("verified");
    const sort = searchParams.get("sort") || "latest";
    const featured = searchParams.get("featured");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limitParam = searchParams.get("limit");
    const pageSize = Math.min(50, Math.max(1, parseInt(limitParam || "12", 10) || 12));

    const currentUser = await getCurrentUser();
    const now = new Date();

    // Only public APPROVED opportunities
    const where: any = {
      status: "APPROVED",
    };

    const andClauses: any[] = [];

    if (category && category !== "all") {
      where.category = category.toLowerCase();
    }

    if (type && type !== "all") {
      where.opportunityType = type.toUpperCase();
    }

    if (mode && mode !== "all") {
      where.mode = mode.toUpperCase();
    }

    if (experience && experience !== "ALL") {
      where.experienceLevel = { in: [experience.toUpperCase(), "ALL"] };
    }

    if (education && education !== "ANY") {
      where.educationLevel = { in: [education.toUpperCase(), "ANY"] };
    }

    if (verified === "true") {
      where.verified = true;
    }

    // Separate compensation filter vs registration fee filter
    if (comp === "paid") {
      where.compensationType = "PAID";
    } else if (comp === "unpaid") {
      where.compensationType = "UNPAID";
    } else if (comp === "not_disclosed") {
      where.compensationType = "NOT_DISCLOSED";
    }

    if (fee === "free" || paid === "free") {
      where.feeType = "FREE";
    } else if (fee === "paid" || paid === "paid") {
      where.feeType = "PAID";
    } else if (fee === "not_disclosed") {
      where.feeType = "NOT_DISCLOSED";
    }

    if (deadline === "24h") {
      where.deadline = { gte: now, lte: new Date(now.getTime() + 24 * 60 * 60 * 1000) };
    } else if (deadline === "7d") {
      where.deadline = { gte: now, lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) };
    } else if (deadline === "30d") {
      where.deadline = { gte: now, lte: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) };
    } else if (deadline === "open") {
      where.deadline = { gte: now };
    } else if (deadline === "closed") {
      where.deadline = { lt: now };
    } else if (deadline !== "all" && searchParams.get("includeExpired") !== "true" && !searchParams.get("ids")) {
      where.deadline = { gte: now };
    }

    if (featured === "true") {
      where.featured = true;
    }

    if (skills && skills.trim()) {
      const skillTerm = skills.trim();
      andClauses.push({
        OR: [
          { skills: { contains: skillTerm, mode: "insensitive" } },
          { title: { contains: skillTerm, mode: "insensitive" } },
          { description: { contains: skillTerm, mode: "insensitive" } },
        ],
      });
    }

    if (location && location.trim()) {
      andClauses.push({
        location: { contains: location.trim(), mode: "insensitive" },
      });
    }

    const idsParam = searchParams.get("ids");
    if (idsParam) {
      const idList = idsParam.split(",").map((i) => i.trim()).filter(Boolean);
      if (idList.length > 0) {
        where.id = { in: idList };
      }
    }

    if (q && q.trim()) {
      const term = q.trim();
      andClauses.push({
        OR: [
          { title: { contains: term, mode: "insensitive" } },
          { organization: { contains: term, mode: "insensitive" } },
          { description: { contains: term, mode: "insensitive" } },
          { skills: { contains: term, mode: "insensitive" } },
          { location: { contains: term, mode: "insensitive" } },
          { eligibility: { contains: term, mode: "insensitive" } },
          { instructor: { contains: term, mode: "insensitive" } },
          { responsibilities: { contains: term, mode: "insensitive" } },
        ],
      });
    }

    if (andClauses.length > 0) {
      where.AND = andClauses;
    }

    let orderBy: any = { createdAt: "desc" };
    if (sort === "deadline") {
      orderBy = { deadline: "asc" };
    } else if (sort === "popular") {
      orderBy = [{ clicksCount: "desc" }, { viewsCount: "desc" }];
    } else if (sort === "featured" || sort === "relevance") {
      orderBy = [{ featured: "desc" }, { clicksCount: "desc" }, { createdAt: "desc" }];
    }

    const [opportunities, totalCount] = await Promise.all([
      prisma.opportunity.findMany({
        where,
        orderBy,
        skip: limitParam && !searchParams.get("page") ? 0 : (page - 1) * pageSize,
        take: pageSize,
        include: {
          createdBy: {
            select: { id: true, name: true, profileImage: true },
          },
          _count: {
            select: {
              applications: true,
              registrations: true,
            },
          },
        },
      }),
      prisma.opportunity.count({ where }),
    ]);

    let bookmarkedIds = new Set<string>();
    if (currentUser) {
      const bookmarks = await prisma.bookmark.findMany({
        where: { userId: currentUser.id },
        select: { opportunityId: true },
      });
      bookmarkedIds = new Set(bookmarks.map((b) => b.opportunityId));
    }

    const enriched = opportunities.map((opp) => ({
      ...opp,
      isBookmarked: bookmarkedIds.has(opp.id),
      applicationsCount: opp._count.applications,
      registrationsCount: opp._count.registrations,
    }));

    return NextResponse.json({
      opportunities: enriched,
      count: enriched.length,
      totalCount,
      page,
      pageSize,
      totalPages: Math.ceil(totalCount / pageSize),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch opportunities" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to submit opportunities." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      title,
      category,
      opportunityType,
      organization,
      logo,
      banner,
      location,
      mode,
      eligibility,
      skills,
      stipend,
      salary,
      registrationFee,
      isPaid,
      isExternal,
      externalUrl,
      applicationUrl,
      deadline,
      startDate,
      endDate,
      contactInfo,
      additionalInfo,
      department,
      duration,
      experienceLevel,
      educationLevel,
      responsibilities,
      requirements,
      benefits,
      instructor,
      curriculum,
      capacity,
      price,
      currency,
      venue,
      meetingUrl,
      agenda,
      faq,
      rules,
      customQuestions,
      hasPrizePool,
      totalPrizePool,
      prizeCurrency,
      prize1st,
      prize2nd,
      prize3rd,
      prizeSpecial,
      prizeDetails,
      sourceName,
    } = body;

    if (!title || !category || !organization || !deadline) {
      return NextResponse.json(
        { error: "Title, category, organization, and deadline are required." },
        { status: 400 }
      );
    }

    const resolvedIsExternal = Boolean(isExternal);
    const candidateUrl = externalUrl?.trim() || applicationUrl?.trim();
    if (resolvedIsExternal && candidateUrl && !isSafeUrl(candidateUrl)) {
      return NextResponse.json(
        { error: "External URL must be a valid http or https link." },
        { status: 400 }
      );
    }
    const finalAppUrl = resolvedIsExternal
      ? candidateUrl || "https://www.nimblux.xyz"
      : applicationUrl?.trim() || "in-platform";

    const baseSlug = slugify(body.slug?.trim() || `${organization}-${title}`);
    const isNativeQuiz = baseSlug === AI_QUIZ_SLUG;
    if (isNativeQuiz && (resolvedIsExternal || organization.trim() !== "NIMBLUX" || user.role !== "ADMIN")) {
      return NextResponse.json({ error: "The NIMBLUX AI Quiz must be created as a native listing by a site admin." }, { status: 403 });
    }
    if (isNativeQuiz && await prisma.opportunity.findUnique({ where: { slug: baseSlug }, select: { id: true } })) {
      return NextResponse.json({ error: "This quiz listing already exists." }, { status: 409 });
    }
    let uniqueSlug = baseSlug;
    let count = 1;
    while (await prisma.opportunity.findUnique({ where: { slug: uniqueSlug } })) {
      uniqueSlug = `${baseSlug}-${count++}`;
    }

    const determinedType = (opportunityType || category || "OTHER").toUpperCase();

    const newOpportunity = await prisma.opportunity.create({
      data: {
        title: title.trim(),
        slug: uniqueSlug,
        description: body.description || "",
        category: category.toLowerCase().trim(),
        opportunityType: determinedType,
        organization: organization.trim(),
        logo: logo?.trim() || null,
        banner: banner?.trim() || null,
        location: location?.trim() || "Remote",
        mode: (mode || "REMOTE").toUpperCase(),
        eligibility: eligibility?.trim() || null,
        skills: skills?.trim() || null,
        stipend: stipend?.trim() || null,
        salary: salary?.trim() || null,
        ...registrationFeeInput(isNativeQuiz ? "Free entry" : price || registrationFee, Boolean(isPaid)),
        compensationType: inferCompensationType({
          stipend,
          salary,
          hasPrizePool: Boolean(hasPrizePool),
          category: category.toLowerCase().trim(),
          opportunityType: determinedType,
        }),
        feeType: inferFeeType({
          registrationFee: isNativeQuiz ? "Free entry" : price || registrationFee,
          isPaid: Boolean(isPaid || (price && price.toLowerCase() !== "free")),
          stipend,
          salary,
          hasPrizePool: Boolean(hasPrizePool),
        }),
        isExternal: resolvedIsExternal,
        externalUrl: resolvedIsExternal ? externalUrl?.trim() || finalAppUrl : null,
        applicationUrl: finalAppUrl,
        deadline: isNativeQuiz ? new Date(REGISTRATION_CLOSE - 1) : new Date(deadline),
        startDate: isNativeQuiz ? new Date(QUIZ_START) : startDate ? new Date(startDate) : null,
        endDate: isNativeQuiz ? new Date(QUIZ_END) : endDate ? new Date(endDate) : null,
        isNimbluxHosted: isNativeQuiz,
        contactInfo: contactInfo?.trim() || null,
        additionalInfo: additionalInfo?.trim() || null,
        department: department?.trim() || null,
        duration: duration?.trim() || null,
        experienceLevel: experienceLevel?.trim() || "ALL",
        educationLevel: educationLevel?.trim() || "ANY",
        responsibilities: responsibilities?.trim() || null,
        requirements: requirements?.trim() || null,
        benefits: benefits?.trim() || null,
        instructor: instructor?.trim() || null,
        curriculum: curriculum?.trim() || null,
        capacity: capacity ? parseInt(capacity) : null,
        price: price?.trim() || null,
        currency: currency?.trim() || prizeCurrency?.trim() || "INR",
        venue: venue?.trim() || null,
        meetingUrl: meetingUrl?.trim() || null,
        agenda: agenda?.trim() || null,
        faq: faq?.trim() || null,
        rules: rules?.trim() || null,
        customQuestions: customQuestions
          ? typeof customQuestions === "string"
            ? customQuestions
            : JSON.stringify(customQuestions)
          : null,
        hasPrizePool: Boolean(hasPrizePool),
        totalPrizePool: totalPrizePool?.trim() || null,
        prizeCurrency: prizeCurrency?.trim() || "INR",
        prize1st: prize1st?.trim() || null,
        prize2nd: prize2nd?.trim() || null,
        prize3rd: prize3rd?.trim() || null,
        prizeSpecial: prizeSpecial?.trim() || null,
        prizeDetails: prizeDetails?.trim() || null,
        sourceName: sourceName?.trim() || null,
        status: body.status === "DRAFT" ? "DRAFT" : "PENDING",
        featured: false,
        verified: false,
        createdById: user.id,
      },
    });

    await prisma.notification.create({
      data: {
        userId: user.id,
        title: "Opportunity Submitted",
        message: `Your submission "${title}" is pending moderator approval.`,
        type: "SYSTEM",
        link: "/dashboard/submissions",
      },
    });

    return NextResponse.json({
      success: true,
      opportunity: newOpportunity,
      message: "Opportunity submitted successfully and queued for moderation.",
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to create opportunity." },
      { status: 500 }
    );
  }
}
