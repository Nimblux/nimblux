import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();

    const opportunity = await prisma.opportunity.findUnique({
      where: { id: params.id },
      select: { id: true, createdById: true },
    });

    if (!opportunity) {
      return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
    }

    if (opportunity.createdById !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const applications = await prisma.opportunityApplication.findMany({
      where: { opportunityId: params.id },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            profileImage: true,
            college: true,
            degree: true,
            graduationYear: true,
            githubUrl: true,
            linkedinUrl: true,
            portfolioUrl: true,
            skills: true,
          },
        },
      },
    });

    return NextResponse.json({ applications });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch applications";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json(
      { error: message },
      { status }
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
      select: { id: true, title: true, organization: true, createdById: true },
    });

    if (!opportunity) {
      return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
    }

    if (opportunity.createdById !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const { applicationId, status, notes, rating, rejectionReason } = body;

    if (!applicationId || typeof applicationId !== "string") {
      return NextResponse.json({ error: "Application ID required" }, { status: 400 });
    }

    const ALLOWED_STATUSES = [
      "SUBMITTED",
      "UNDER_REVIEW",
      "SHORTLISTED",
      "INTERVIEW",
      "SELECTED",
      "REJECTED",
      "WAITLISTED",
    ] as const;

    if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid application status" }, { status: 400 });
    }

    if (rating !== undefined && rating !== null && (typeof rating !== "number" || rating < 0 || rating > 5)) {
      return NextResponse.json({ error: "Rating must be between 0 and 5" }, { status: 400 });
    }

    const existingApplication = await prisma.opportunityApplication.findFirst({
      where: {
        id: applicationId,
        opportunityId: params.id,
      },
      include: {
        opportunity: { select: { title: true, organization: true } },
      },
    });

    if (!existingApplication) {
      return NextResponse.json(
        { error: "Application not found for this opportunity" },
        { status: 404 }
      );
    }

    const updated = await prisma.opportunityApplication.update({
      where: { id: existingApplication.id },
      data: {
        status: status || undefined,
        notes: notes !== undefined ? notes : undefined,
        rating: rating !== undefined ? rating : undefined,
        rejectionReason: rejectionReason !== undefined ? rejectionReason : undefined,
      },
    });

    if (status && status !== existingApplication.status) {
      await prisma.applicationStatusHistory.create({
        data: {
          applicationId: existingApplication.id,
          status,
          note:
            typeof rejectionReason === "string" && rejectionReason.trim()
              ? rejectionReason.trim()
              : `Stage updated to ${status.replace(/_/g, " ")} by organizer.`,
          source: "ORGANIZER",
          actorId: user.id,
        },
      });

      const { buildTransactionalHtml, sendTrackedEmail } = await import("@/lib/email-jobs");
      await sendTrackedEmail({
        to: existingApplication.email,
        userId: existingApplication.userId,
        templateKey: "APPLICATION_STATUS_UPDATED",
        subject: `Update on your application for ${existingApplication.opportunity.title}`,
        idempotencyKey: `app-status-${existingApplication.id}-${status}-${Date.now()}`,
        respectsEmailPref: true,
        metadata: { opportunityId: params.id, applicationId: existingApplication.id, status },
        html: buildTransactionalHtml({
          badge: "APPLICATION UPDATE",
          title: `${existingApplication.opportunity.title} — ${status.replace(/_/g, " ")}`,
          greeting: `Hi ${existingApplication.name},`,
          paragraphs: [
            `The organizing team at ${existingApplication.opportunity.organization} updated your application status to "${status.replace(/_/g, " ")}".`,
            ...(rejectionReason ? [`Feedback note: ${rejectionReason}`] : []),
          ],
          ctaLabel: "View Application Timeline",
          ctaUrl: "https://www.nimblux.in/dashboard/applications",
        }),
      }).catch(() => {});
    }

    // Notify candidate if status changed
    if (status) {
      const statusTitleMap: Record<string, string> = {
        SHORTLISTED: "Application Shortlisted! ⭐",
        INTERVIEW: "Interview Round Invitation 📞",
        SELECTED: "Congratulations! You are Selected 🎉",
        REJECTED: "Application Status Update",
        UNDER_REVIEW: "Application Under Review ⏳",
      };

      const statusMsgMap: Record<string, string> = {
        SHORTLISTED: `Great news! You have been shortlisted for "${opportunity.title}" at ${opportunity.organization}.`,
        INTERVIEW: `You have been selected for an interview for "${opportunity.title}". Check your dashboard for details.`,
        SELECTED: `Congratulations! You have been selected for "${opportunity.title}" at ${opportunity.organization}.`,
        REJECTED: `Thank you for applying to "${opportunity.title}". Your application status has been updated.`,
        UNDER_REVIEW: `Your application for "${opportunity.title}" is currently being reviewed by the hiring team.`,
      };

      await prisma.notification.create({
        data: {
          userId: updated.userId,
          title: statusTitleMap[status] || "Application Update",
          message: statusMsgMap[status] || `Your application status for "${opportunity.title}" is now ${status}.`,
          type: "OPPORTUNITY",
          link: "/dashboard/applications",
        },
      });
    }

    return NextResponse.json({
      success: true,
      application: updated,
      message: "Application updated successfully.",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update application";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json(
      { error: message },
      { status }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    const opportunity = await prisma.opportunity.findUnique({
      where: { id: params.id },
      select: { id: true, title: true, organization: true, createdById: true },
    });

    if (!opportunity) {
      return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
    }
    if (opportunity.createdById !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const { applicationIds, status, note, confirmBulk } = body;
    const ALLOWED_STATUSES = [
      "SUBMITTED",
      "UNDER_REVIEW",
      "SHORTLISTED",
      "INTERVIEW",
      "SELECTED",
      "REJECTED",
      "WAITLISTED",
    ] as const;

    if (!Array.isArray(applicationIds) || applicationIds.length === 0) {
      return NextResponse.json({ error: "Select at least one candidate." }, { status: 400 });
    }
    if (!status || !ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid target status." }, { status: 400 });
    }

    const targets = await prisma.opportunityApplication.findMany({
      where: {
        id: { in: applicationIds.map(String) },
        opportunityId: params.id,
      },
      select: { id: true, userId: true, name: true, email: true, status: true },
    });

    if (targets.length === 0) {
      return NextResponse.json({ error: "No matching applications found for this opportunity." }, { status: 404 });
    }

    if (!confirmBulk) {
      return NextResponse.json({
        preview: true,
        count: targets.length,
        targetStatus: status,
        recipients: targets.map((t) => ({ id: t.id, name: t.name, email: t.email, currentStatus: t.status })),
      });
    }

    const cleanNote =
      typeof note === "string" && note.trim()
        ? note.trim().slice(0, 400)
        : `Bulk status update to ${status.replace(/_/g, " ")}.`;

    await prisma.$transaction(async (tx) => {
      await tx.opportunityApplication.updateMany({
        where: { id: { in: targets.map((t) => t.id) }, opportunityId: params.id },
        data: { status },
      });

      for (const t of targets) {
        await tx.applicationStatusHistory.create({
          data: {
            applicationId: t.id,
            status,
            note: cleanNote,
            source: "ORGANIZER",
            actorId: user.id,
          },
        });
      }
    });

    const { buildTransactionalHtml, sendTrackedEmail } = await import("@/lib/email-jobs");
    const batchKey = Date.now();
    for (const t of targets) {
      await sendTrackedEmail({
        to: t.email,
        userId: t.userId,
        templateKey: "APPLICATION_BULK_UPDATE",
        subject: `Update on ${opportunity.title}: ${status.replace(/_/g, " ")}`,
        idempotencyKey: `app-bulk-${t.id}-${status}-${batchKey}`,
        respectsEmailPref: true,
        metadata: { opportunityId: params.id, applicationId: t.id, status },
        html: buildTransactionalHtml({
          badge: "APPLICATION UPDATE",
          title: `${opportunity.title} — ${status.replace(/_/g, " ")}`,
          greeting: `Hi ${t.name},`,
          paragraphs: [
            `${opportunity.organization} updated your application status to "${status.replace(/_/g, " ")}".`,
            cleanNote,
          ],
          ctaLabel: "View Application",
          ctaUrl: "https://www.nimblux.in/dashboard/applications",
        }),
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      updatedCount: targets.length,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to run bulk update";
    const status = message === "UNAUTHORIZED" ? 401 : message === "FORBIDDEN" ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
