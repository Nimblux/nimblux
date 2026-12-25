import { boundedText, boundedPage, boundedIds, isCacheableDiscoveryQuery, normalizeDiscoveryParams } from "@/lib/discovery-query-limits";
import { revalidateOpportunityCaches } from "@/lib/revalidate-public";
import { registrationFeeInput } from "@/lib/opportunity-fees";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { AI_QUIZ_SLUG, QUIZ_START, QUIZ_END, REGISTRATION_CLOSE } from "@/lib/ai-quiz";
import { inferCompensationType, inferFeeType } from "@/lib/compensation";
import { loadPublicWithResilience } from "@/lib/db-health";
import { buildOpportunityListWhere, buildOpportunityOrderBy } from "@/lib/public-discovery";
import { externalRegistrationUrlError, isOmittedListingImage, isUsableImageUrl, requiredListingMediaError } from "@/lib/opportunity-media";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = boundedText(searchParams.get("q"));
    const category = boundedText(searchParams.get("category"),60);
    const type = boundedText(searchParams.get("type"),60);
    const mode = boundedText(searchParams.get("mode"),60);
    const paid = boundedText(searchParams.get("paid"),60);
    const comp = boundedText(searchParams.get("comp"),60);
    const fee = boundedText(searchParams.get("fee"),60);
    const skills = boundedText(searchParams.get("skills"));
    const location = boundedText(searchParams.get("location"));
    const experience = boundedText(searchParams.get("experience"),60);
    const education = boundedText(searchParams.get("education"),60);
    const deadline = boundedText(searchParams.get("deadline"),60);
    const verified = boundedText(searchParams.get("verified"),60);
    const sort = boundedText(searchParams.get("sort"),40) || "latest";
    const featured = boundedText(searchParams.get("featured"),60);
    const includeExpired = boundedText(searchParams.get("includeExpired"),60);
    const idsParam = boundedIds(searchParams.get("ids"));
    const page = boundedPage(searchParams.get("page"));
    const limitParam = searchParams.get("limit");
    const pageSize = Math.min(50, Math.max(1, parseInt(limitParam || "12", 10) || 12));

    const input = { category,mode,paid,comp,fee,experience,education,deadline,verified,sort,featured,includeExpired };
    const normalized = normalizeDiscoveryParams(input);
    const canonical = Object.entries(input).every(([key,value]) => !value || !!normalized[key as keyof typeof normalized]);
    const cacheable = canonical && isCacheableDiscoveryQuery({q,skills,location,ids:idsParam,page:String(page),type,limit:pageSize});
    const currentUser = await getCurrentUser();
    const cacheKey = `api:opportunities:${JSON.stringify({
      q: q?.trim().toLowerCase() || "",
      category: category?.toLowerCase() || "all",
      type: type?.toUpperCase() || "all",
      mode: mode?.toUpperCase() || "all",
      paid: paid || "",
      comp: comp || "all",
      fee: fee || "all",
      skills: skills?.trim().toLowerCase() || "",
      location: location?.trim().toLowerCase() || "",
      experience: experience?.toUpperCase() || "ALL",
      education: education?.toUpperCase() || "ANY",
      deadline: deadline || (includeExpired === "true" ? "all" : "open"),
      verified: verified || "all",
      featured: featured || "",
      ids: idsParam || "",
      sort,
      page,
      pageSize,
      hasLimitOnly: Boolean(limitParam && !searchParams.get("page")),
    })}`;

    const publicRes = await loadPublicWithResilience({
      cacheKey,
      route: "/api/opportunities",
      useNextCache:cacheable,
      revalidateSeconds: 300,
      tags: ["opportunities"],
      fetcher: async () => {
        const where = buildOpportunityListWhere({
          q,
          category,
          type,
          mode,
          paid,
          comp,
          fee,
          skills,
          location,
          experience,
          education,
          deadline,
          verified,
          featured,
          includeExpired,
          ids: idsParam,
          status: includeExpired === "true" ? "all" : "open",
          now: new Date(),
        });
        const orderBy = buildOpportunityOrderBy(sort);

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

        return { opportunities, totalCount };
      },
    });

    if (!publicRes.data) {
      return NextResponse.json(
        {
          error: "Opportunities service is temporarily unavailable. Please retry.",
          retryable: true,
          code: publicRes.errorCode || "DB_UNAVAILABLE",
        },
        {
          status: 503,
          headers: { "Cache-Control": "no-store", "Retry-After": "15" },
        }
      );
    }

    let bookmarkedIds = new Set<string>();
    if (currentUser) {
      try {
        const bookmarks = await prisma.bookmark.findMany({
          where: { userId: currentUser.id },
          select: { opportunityId: true },
        });
        bookmarkedIds = new Set(bookmarks.map((b) => b.opportunityId));
      } catch {
        // Optional personalization failure should not take down public listings
      }
    }

    const enriched = publicRes.data.opportunities.map((opp: any) => ({
      ...opp,
      rejectionReason: undefined,
      approvedById: undefined,
      meetingUrl: undefined,
      isBookmarked: bookmarkedIds.has(opp.id),
      applicationsCount: opp._count?.applications ?? opp.applicationsCount ?? 0,
      registrationsCount: opp._count?.registrations ?? opp.registrationsCount ?? 0,
    }));

    return NextResponse.json(
      {
        opportunities: enriched,
        count: enriched.length,
        totalCount: publicRes.data.totalCount,
        page,
        pageSize,
        totalPages: Math.ceil(publicRes.data.totalCount / pageSize),
        dataStatus: publicRes.status,
        fetchedAt: publicRes.fetchedAt,
      },
      {
        headers: {
          "Vary": "Cookie",
          "Cache-Control": currentUser || req.cookies.has("nimblux_session")
            ? "private, no-store"
            : !cacheable || publicRes.status === "stale_fallback"
            ? "no-store"
            : "public, s-maxage=300, stale-while-revalidate=900",
        },
      }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: "Failed to fetch opportunities", retryable: true },
      { status: 503, headers: { "Cache-Control": "no-store" } }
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
      officialSourceUrl,
    } = body;

    if (!title || !category || !organization || !deadline) {
      return NextResponse.json(
        { error: "Title, category, organization, and deadline are required." },
        { status: 400 }
      );
    }

    const mediaError = requiredListingMediaError({ logo, banner });
    if (mediaError) {
      return NextResponse.json({ error: mediaError }, { status: 400 });
    }

    const resolvedIsExternal = Boolean(isExternal);
    const candidateSource = isOmittedListingImage(externalUrl) ? applicationUrl : externalUrl;
    if (resolvedIsExternal && externalRegistrationUrlError(candidateSource)) {
      return NextResponse.json(
        { error: "Enter a valid external application or registration link (https:// or http://)." },
        { status: 400 }
      );
    }
    if (!isOmittedListingImage(officialSourceUrl) && externalRegistrationUrlError(officialSourceUrl)) {
      return NextResponse.json({ error: "Official source link must be a valid http or https URL." }, { status: 400 });
    }
    const candidateUrl = typeof candidateSource === "string" ? candidateSource.trim() : "";
    const finalAppUrl = resolvedIsExternal
      ? candidateUrl
      : typeof applicationUrl === "string" && applicationUrl.trim() ? applicationUrl.trim() : "in-platform";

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
        logo: isUsableImageUrl(logo) ? logo.trim() : null,
        banner: isUsableImageUrl(banner) ? banner.trim() : null,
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
          category: category.toLowerCase().trim(),
          opportunityType: determinedType,
          description: body.description || "",
          isExternal: resolvedIsExternal,
          registrationFee: isNativeQuiz ? "Free entry" : price || registrationFee,
          isPaid: Boolean(isPaid || (price && price.toLowerCase() !== "free")),
          stipend,
          salary,
          hasPrizePool: Boolean(hasPrizePool),
        }),
        isExternal: resolvedIsExternal,
        externalUrl: resolvedIsExternal ? finalAppUrl : null,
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
        officialSourceUrl: isUsableImageUrl(officialSourceUrl) ? officialSourceUrl.trim() : null,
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

    revalidateOpportunityCaches(newOpportunity.category);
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
