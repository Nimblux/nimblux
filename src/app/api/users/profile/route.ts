import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { slugify } from "@/lib/utils";

export async function GET() {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        profileImage: true,
        profileImageUrl: true,
        college: true,
        degree: true,
        skills: true,
        graduationYear: true,
        location: true,
        bio: true,
        githubUrl: true,
        linkedinUrl: true,
        portfolioUrl: true,
        phone: true,
        googleId: true,
        authProvider: true,
        interests: true,
        preferredModes: true,
        educationLevel: true,
        currentCourse: true,
        preferredCategories: true,
        preferredLocations: true,
        careerGoals: true,
        projectLinks: true,
        resumeUrl: true,
        digestFrequency: true,
        emailNotifications: true,
        deadlineReminders: true,
        aiConsent: true,
        resumeStorageConsent: true,
        passportPublic: true,
        passportSlug: true,
        referralCode: true,
        pointsBalance: true,
        createdAt: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const latestApp = await prisma.opportunityApplication.findFirst({
      where: { userId: sessionUser.id, resumeUrl: { not: null } },
      orderBy: { createdAt: "desc" },
      select: { resumeUrl: true },
    });

    const resolvedImage = user.profileImageUrl || user.profileImage || null;

    return NextResponse.json({
      user: {
        ...user,
        profileImage: resolvedImage,
        profileImageUrl: resolvedImage,
        resumeUrl: user.resumeUrl || latestApp?.resumeUrl || null,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      name,
      profileImage,
      profileImageUrl,
      college,
      degree,
      skills,
      graduationYear,
      location,
      bio,
      githubUrl,
      linkedinUrl,
      portfolioUrl,
      phone,
      interests,
      preferredModes,
      educationLevel,
      resumeUrl,
      digestFrequency,
      emailNotifications,
      deadlineReminders,
      currentCourse,
      preferredCategories,
      preferredLocations,
      careerGoals,
      projectLinks,
      aiConsent,
      resumeStorageConsent,
      passportPublic,
      passportSlug,
    } = body;

    const newImage = (profileImageUrl || profileImage)?.trim() || null;

    const { isSafeUrl } = await import("@/lib/url-safety");
    const urlChecks: Array<[string, string | null | undefined]> = [
      ["profile image", newImage],
      ["GitHub URL", githubUrl],
      ["LinkedIn URL", linkedinUrl],
      ["portfolio URL", portfolioUrl],
      ["resume URL", resumeUrl],
    ];
    for (const [label, val] of urlChecks) {
      if (val && typeof val === "string" && val.trim() && !isSafeUrl(val.trim())) {
        return NextResponse.json({ error: `Invalid ${label}. Must start with http(s):// or /` }, { status: 400 });
      }
    }

    let resolvedPassportSlug: string | undefined = undefined;
    if (passportSlug !== undefined) {
      const cleaned = slugify(String(passportSlug || ""));
      resolvedPassportSlug = cleaned || sessionUser.id;
    }

    const updated = await prisma.user.update({
      where: { id: sessionUser.id },
      data: {
        name: name !== undefined ? name.trim() : undefined,
        profileImage: profileImage !== undefined || profileImageUrl !== undefined ? newImage : undefined,
        profileImageUrl: profileImage !== undefined || profileImageUrl !== undefined ? newImage : undefined,
        college: college !== undefined ? college?.trim() || null : undefined,
        degree: degree !== undefined ? degree?.trim() || null : undefined,
        skills: skills !== undefined ? skills?.trim() || null : undefined,
        graduationYear: graduationYear !== undefined ? graduationYear?.trim() || null : undefined,
        location: location !== undefined ? location?.trim() || null : undefined,
        bio: bio !== undefined ? bio?.trim() || null : undefined,
        githubUrl: githubUrl !== undefined ? githubUrl?.trim() || null : undefined,
        linkedinUrl: linkedinUrl !== undefined ? linkedinUrl?.trim() || null : undefined,
        portfolioUrl: portfolioUrl !== undefined ? portfolioUrl?.trim() || null : undefined,
        phone: phone !== undefined ? phone?.trim() || null : undefined,
        interests: interests !== undefined ? interests?.trim() || null : undefined,
        preferredModes: preferredModes !== undefined ? preferredModes?.trim() || null : undefined,
        educationLevel: educationLevel !== undefined ? educationLevel?.trim() || null : undefined,
        currentCourse: currentCourse !== undefined ? currentCourse?.trim() || null : undefined,
        preferredCategories: preferredCategories !== undefined ? preferredCategories?.trim() || null : undefined,
        preferredLocations: preferredLocations !== undefined ? preferredLocations?.trim() || null : undefined,
        careerGoals: careerGoals !== undefined ? careerGoals?.trim() || null : undefined,
        projectLinks: projectLinks !== undefined ? projectLinks?.trim() || null : undefined,
        resumeUrl: resumeUrl !== undefined ? resumeUrl?.trim() || null : undefined,
        digestFrequency: digestFrequency !== undefined ? String(digestFrequency) : undefined,
        emailNotifications: emailNotifications !== undefined ? Boolean(emailNotifications) : undefined,
        deadlineReminders: deadlineReminders !== undefined ? Boolean(deadlineReminders) : undefined,
        aiConsent: aiConsent !== undefined ? Boolean(aiConsent) : undefined,
        resumeStorageConsent: resumeStorageConsent !== undefined ? Boolean(resumeStorageConsent) : undefined,
        passportPublic: passportPublic !== undefined ? Boolean(passportPublic) : undefined,
        passportSlug: resolvedPassportSlug,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        profileImage: true,
        profileImageUrl: true,
        college: true,
        degree: true,
        skills: true,
        graduationYear: true,
        location: true,
        bio: true,
        githubUrl: true,
        linkedinUrl: true,
        portfolioUrl: true,
        phone: true,
        interests: true,
        preferredModes: true,
        educationLevel: true,
        currentCourse: true,
        preferredCategories: true,
        preferredLocations: true,
        careerGoals: true,
        projectLinks: true,
        resumeUrl: true,
        digestFrequency: true,
        emailNotifications: true,
        deadlineReminders: true,
        aiConsent: true,
        resumeStorageConsent: true,
        passportPublic: true,
        passportSlug: true,
        referralCode: true,
        pointsBalance: true,
      },
    });

    return NextResponse.json({
      success: true,
      user: {
        ...updated,
        profileImage: updated.profileImageUrl || updated.profileImage || null,
        profileImageUrl: updated.profileImageUrl || updated.profileImage || null,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
