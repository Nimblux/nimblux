import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { isCloudinaryConfigured } from "@/lib/cloudinary";

export async function GET() {
  try {
    await requireAdmin();
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      activeUsers,
      totalOpportunities,
      pendingOpportunities,
      approvedOpportunities,
      rejectedOpportunities,
      expiredOpportunities,
      pendingOrganizers,
      totalEvents,
      totalHackathons,
      pendingHackathons,
      totalReports,
      clicksAggregate,
      galleryAlbums,
      galleryPhotos,
      issuedCertificates,
      revokedCertificates,
      pendingTemplates,
      failedCertEmails,
      newsletterConfirmed,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: "ACTIVE", updatedAt: { gte: thirtyDaysAgo } } }),
      prisma.opportunity.count(),
      prisma.opportunity.count({ where: { status: "PENDING" } }),
      prisma.opportunity.count({ where: { status: "APPROVED" } }),
      prisma.opportunity.count({ where: { status: "REJECTED" } }),
      prisma.opportunity.count({ where: { status: "APPROVED", deadline: { lt: now } } }),
      prisma.user.count({ where: { isOrganizer: true, isVerifiedOrganizer: false } }),
      prisma.event.count(),
      prisma.hackathon.count(),
      prisma.hackathon.count({ where: { status: "PENDING" } }),
      prisma.report.count({ where: { status: "PENDING" } }),
      prisma.opportunity.aggregate({ _sum: { clicksCount: true, viewsCount: true } }),
      prisma.galleryAlbum.count(),
      prisma.galleryPhoto.count(),
      prisma.issuedCertificate.count(),
      prisma.issuedCertificate.count({ where: { verificationStatus: "REVOKED" } }),
      prisma.certificateTemplate.count({ where: { approvalStatus: "PENDING" } }),
      prisma.issuedCertificate.count({ where: { emailStatus: "FAILED" } }),
      prisma.newsletterSubscriber.count({ where: { status: "CONFIRMED" } }),
      prisma.adminAuditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { admin: { select: { name: true, email: true } } },
      }),
    ]);

    return NextResponse.json({
      stats: {
        totalUsers,
        activeUsers,
        totalOpportunities,
        pendingOpportunities,
        approvedOpportunities,
        rejectedOpportunities,
        expiredOpportunities,
        pendingOrganizers,
        totalEvents,
        totalHackathons,
        pendingHackathons,
        pendingReports: totalReports,
        totalClicks: clicksAggregate._sum.clicksCount || 0,
        totalViews: clicksAggregate._sum.viewsCount || 0,
        galleryAlbums,
        galleryPhotos,
        issuedCertificates,
        revokedCertificates,
        pendingTemplates,
        failedCertEmails,
        newsletterConfirmed,
      },
      recentAuditLogs,
      systemHealth: {
        database: "CONNECTED",
        cloudinary: isCloudinaryConfigured ? "CONFIGURED" : "MISSING",
        smtp: process.env.SMTP_PASS ? "CONFIGURED" : "MISSING",
      },
    });
  } catch (error: any) {
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
