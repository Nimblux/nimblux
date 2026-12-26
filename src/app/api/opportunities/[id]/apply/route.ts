import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ application: null });
    }

    const application = await prisma.opportunityApplication.findUnique({
      where: {
        opportunityId_userId: {
          opportunityId: params.id,
          userId: user.id,
        },
      },
    });

    return NextResponse.json({ application });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch application" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required to apply." },
        { status: 401 }
      );
    }

    const opportunity = await prisma.opportunity.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        title: true,
        organization: true,
        slug: true,
        deadline: true,
        decisionDate: true,
        isExternal: true,
        customFormSchema: true,
        createdById: true,
        status: true,
      },
    });

    if (!opportunity) {
      return NextResponse.json(
        { error: "Opportunity not found." },
        { status: 404 }
      );
    }

    if (opportunity.status !== "APPROVED") {
      return NextResponse.json(
        { error: "This opportunity is not currently open for applications." },
        { status: 400 }
      );
    }

    if (new Date() > new Date(opportunity.deadline)) {
      return NextResponse.json(
        { error: "The deadline for this opportunity has passed." },
        { status: 400 }
      );
    }

    // Check if already applied
    const existing = await prisma.opportunityApplication.findUnique({
      where: {
        opportunityId_userId: {
          opportunityId: params.id,
          userId: user.id,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: "You have already submitted an application for this opportunity.", application: existing },
        { status: 400 }
      );
    }

    const body = await req.json();
    const {
      name,
      email,
      phone,
      college,
      degree,
      graduationYear,
      resumeUrl,
      portfolioUrl,
      githubUrl,
      linkedinUrl,
      skills,
      coverLetter,
      answers,
      formAnswers,
      statusSource,
    } = body;

    if (!name || !email) {
      return NextResponse.json(
        { error: "Name and email are required for application." },
        { status: 400 }
      );
    }

    const { isSafeUrl } = await import("@/lib/url-safety");
    for (const [label, val] of [
      ["Resume URL", resumeUrl],
      ["Portfolio URL", portfolioUrl],
      ["GitHub URL", githubUrl],
      ["LinkedIn URL", linkedinUrl],
    ] as Array<[string, string | null | undefined]>) {
      if (val && typeof val === "string" && val.trim() && !isSafeUrl(val.trim())) {
        return NextResponse.json(
          { error: `Invalid ${label}. Must start with http(s):// or /` },
          { status: 400 }
        );
      }
    }

    const isSelfTrackedExternal = Boolean(opportunity.isExternal) && statusSource === "EXTERNAL_SELF_REPORTED";

    const { parseCustomFormSchema, validateCustomFormAnswers } = await import("@/lib/custom-forms");
    const customSchemaFields = parseCustomFormSchema(opportunity.customFormSchema);
    let validatedFormAnswersJson: string | null = null;

    if (!isSelfTrackedExternal && customSchemaFields.length > 0) {
      const answerMap =
        formAnswers && typeof formAnswers === "object"
          ? formAnswers
          : Array.isArray(answers)
          ? Object.fromEntries(answers.map((a: any) => [a.questionId, a.answer]))
          : {};
      const check = validateCustomFormAnswers(customSchemaFields, answerMap);
      if (!check.valid) {
        const firstMsg = Object.values(check.errors)[0] || "Please check required form responses.";
        return NextResponse.json(
          { error: firstMsg, fieldErrors: check.errors },
          { status: 400 }
        );
      }
      validatedFormAnswersJson = JSON.stringify(check.sanitized);
    }

    const application = await prisma.opportunityApplication.create({
      data: {
        opportunityId: params.id,
        userId: user.id,
        name: name.trim(),
        email: email.trim(),
        phone: phone?.trim() || user.phone || null,
        college: college?.trim() || user.college || null,
        degree: degree?.trim() || user.degree || null,
        graduationYear: graduationYear?.trim() || user.graduationYear || null,
        resumeUrl: resumeUrl?.trim() || null,
        portfolioUrl: portfolioUrl?.trim() || user.portfolioUrl || null,
        githubUrl: githubUrl?.trim() || user.githubUrl || null,
        linkedinUrl: linkedinUrl?.trim() || user.linkedinUrl || null,
        skills: skills?.trim() || user.skills || null,
        coverLetter: coverLetter?.trim() || null,
        answers: answers ? (typeof answers === "string" ? answers : JSON.stringify(answers)) : null,
        formAnswers: validatedFormAnswersJson,
        status: "SUBMITTED",
        statusSource: isSelfTrackedExternal ? "EXTERNAL_SELF_REPORTED" : "NATIVE",
        externalAppliedAt: isSelfTrackedExternal ? new Date() : null,
        decisionExpectedAt: opportunity.decisionDate ?? null,
      },
    });

    await prisma.applicationStatusHistory.create({
      data: {
        applicationId: application.id,
        status: "SUBMITTED",
        note: isSelfTrackedExternal
          ? "Marked as applied on external official website by student."
          : "Application submitted directly via NIMBLUX.",
        source: isSelfTrackedExternal ? "EXTERNAL_SELF_REPORTED" : "NATIVE",
        actorId: user.id,
      },
    });

    const { buildTransactionalHtml, sendTrackedEmail } = await import("@/lib/email-jobs");
    await sendTrackedEmail({
      to: application.email,
      userId: user.id,
      templateKey: "APPLICATION_SUBMITTED",
      subject: `Application recorded: ${opportunity.title}`,
      idempotencyKey: `app-submitted-${application.id}`,
      respectsEmailPref: true,
      metadata: { opportunityId: opportunity.id, applicationId: application.id },
      html: buildTransactionalHtml({
        badge: isSelfTrackedExternal ? "EXTERNAL TRACKER" : "NATIVE APPLICATION",
        title: `Your application for ${opportunity.title}`,
        greeting: `Hi ${application.name},`,
        paragraphs: [
          isSelfTrackedExternal
            ? `You logged an external application to ${opportunity.organization} for "${opportunity.title}". Update its status anytime from your NIMBLUX dashboard.`
            : `Your application to ${opportunity.organization} for "${opportunity.title}" was submitted on NIMBLUX and routed to the organizer review pipeline.`,
          opportunity.decisionDate
            ? `Expected decision window: around ${new Date(opportunity.decisionDate).toLocaleDateString("en-IN", { dateStyle: "medium" })}.`
            : "You will be notified immediately when the organizer reviews or updates your application stage.",
        ],
        ctaLabel: "Track My Application",
        ctaUrl: "https://www.nimblux.in/dashboard/applications",
      }),
    }).catch(() => {});

    // Notify candidate
    await prisma.notification.create({
      data: {
        userId: user.id,
        title: `Application Submitted 🚀`,
        message: `Your application for "${opportunity.title}" at ${opportunity.organization} was successfully submitted. Track your status in your dashboard.`,
        type: "OPPORTUNITY",
        link: `/dashboard/applications`,
      },
    });

    // Notify organizer if exists
    if (opportunity.createdById && opportunity.createdById !== user.id) {
      await prisma.notification.create({
        data: {
          userId: opportunity.createdById,
          title: `New Candidate Applied 👤`,
          message: `${name} has applied for "${opportunity.title}". Review their submission in your organizer console.`,
          type: "OPPORTUNITY",
          link: `/organizer/opportunities/${opportunity.id}`,
        },
      });
    }

    return NextResponse.json({
      success: true,
      application,
      message: "Application submitted successfully!",
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to submit application." },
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
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const existing = await prisma.opportunityApplication.findUnique({
      where: {
        opportunityId_userId: {
          opportunityId: params.id,
          userId: user.id,
        },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    if (existing.statusSource !== "EXTERNAL_SELF_REPORTED") {
      return NextResponse.json(
        { error: "Native application statuses are verified and updated only by the organizer." },
        { status: 403 }
      );
    }

    const { status, note } = await req.json();
    const ALLOWED = ["SUBMITTED", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED", "WITHDRAWN"];
    if (!status || !ALLOWED.includes(status)) {
      return NextResponse.json({ error: "Invalid self-tracked status." }, { status: 400 });
    }

    const updated = await prisma.opportunityApplication.update({
      where: { id: existing.id },
      data: { status },
    });

    await prisma.applicationStatusHistory.create({
      data: {
        applicationId: existing.id,
        status,
        note: typeof note === "string" && note.trim() ? note.trim().slice(0, 300) : "Self-updated by applicant for external portal.",
        source: "EXTERNAL_SELF_REPORTED",
        actorId: user.id,
      },
    });

    return NextResponse.json({ success: true, application: updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to update external application tracking." },
      { status: 500 }
    );
  }
}
