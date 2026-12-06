import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "You must be signed in to become an organizer." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const {
      organizationName,
      organizationLogo,
      organizationBio,
      organizationWebsite,
      organizationEmail,
      organizationPhone,
      organizationLocation,
      organizationType,
      organizationLinkedin,
      organizationTwitter,
      organizationInstagram,
      organizationGithub,
      requestVerification,
    } = body;

    if (!organizationName || !organizationName.trim()) {
      return NextResponse.json(
        { error: "Organization name is required." },
        { status: 400 }
      );
    }

    const { isSafeUrl } = await import("@/lib/url-safety");
    for (const [label, val] of [
      ["logo URL", organizationLogo],
      ["website URL", organizationWebsite],
      ["LinkedIn URL", organizationLinkedin],
      ["Twitter URL", organizationTwitter],
      ["Instagram URL", organizationInstagram],
      ["GitHub URL", organizationGithub],
    ] as Array<[string, string | null | undefined]>) {
      if (val && typeof val === "string" && val.trim() && !isSafeUrl(val)) {
        return NextResponse.json({ error: `Invalid ${label}. Must use http(s) or relative / path.` }, { status: 400 });
      }
    }

    // Update user to activate Organizer Workspace
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        isOrganizer: true,
        organizationName: organizationName.trim(),
        organizationLogo: organizationLogo?.trim() || null,
        organizationBio: organizationBio?.trim() || null,
        organizationWebsite: organizationWebsite?.trim() || null,
        organizationEmail: organizationEmail?.trim() || user.email,
        organizationPhone: organizationPhone?.trim() || null,
        organizationLocation: organizationLocation?.trim() || "Remote",
        organizationType: organizationType?.trim() || "COMPANY",
        organizationLinkedin: organizationLinkedin?.trim() || null,
        organizationTwitter: organizationTwitter?.trim() || null,
        organizationInstagram: organizationInstagram?.trim() || null,
        organizationGithub: organizationGithub?.trim() || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isOrganizer: true,
        isVerifiedOrganizer: true,
        organizationName: true,
        organizationLogo: true,
        organizationInstagram: true,
      },
    });

    // Send onboarding confirmation notification
    await prisma.notification.create({
      data: {
        userId: user.id,
        title: "Organizer Workspace Activated! 🚀",
        message: `Welcome to NIMBLUX Organizer, ${organizationName.trim()}. You can now publish opportunities, review applicants, and host hackathons.`,
        type: "SYSTEM",
        link: "/organizer",
      },
    });

    if (requestVerification) {
      await prisma.notification.create({
        data: {
          userId: user.id,
          title: "Verification Request Received",
          message: "Your organization verification request has been submitted for review. You can start creating opportunities immediately.",
          type: "SYSTEM",
          link: "/organizer/organization",
        },
      });
    }

    return NextResponse.json({
      success: true,
      user: updatedUser,
      message: "Organizer Workspace successfully activated!",
    });
  } catch (error: any) {
    console.error("Organizer onboarding error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to activate organizer workspace." },
      { status: 500 }
    );
  }
}
