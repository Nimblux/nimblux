import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { buildGoogleCalendarUrl } from "@/lib/ics";

export async function GET() {
  try {
    const user = await requireAuth();

    const [bookmarks, reminders, applications, registrations, hackathonRegs] = await Promise.all([
      prisma.bookmark.findMany({
        where: { userId: user.id },
        include: {
          opportunity: {
            select: { id: true, title: true, slug: true, organization: true, category: true, deadline: true, location: true, mode: true },
          },
        },
      }),
      prisma.deadlineReminder.findMany({
        where: { userId: user.id },
        include: {
          opportunity: {
            select: { id: true, title: true, slug: true, organization: true, category: true, deadline: true, location: true, mode: true },
          },
        },
      }),
      prisma.opportunityApplication.findMany({
        where: { userId: user.id },
        include: {
          opportunity: {
            select: { id: true, title: true, slug: true, organization: true, category: true, deadline: true, decisionDate: true, location: true, mode: true },
          },
        },
      }),
      prisma.opportunityRegistration.findMany({
        where: { userId: user.id, status: { not: "CANCELLED" } },
        include: {
          opportunity: {
            select: { id: true, title: true, slug: true, organization: true, category: true, startDate: true, deadline: true, location: true, mode: true },
          },
        },
      }),
      prisma.hackathonRegistration.findMany({
        where: { userId: user.id },
        include: {
          hackathon: {
            select: { id: true, title: true, slug: true, organizerName: true, startDate: true, regEndDate: true, location: true, mode: true },
          },
        },
      }),
    ]);

    const eventsMap = new Map<string, any>();

    for (const b of bookmarks) {
      if (!b.opportunity) continue;
      eventsMap.set(`opp-deadline-${b.opportunity.id}`, {
        id: `opp-${b.opportunity.id}`,
        title: `Deadline: ${b.opportunity.title}`,
        organization: b.opportunity.organization,
        kind: "BOOKMARK_DEADLINE",
        category: b.opportunity.category,
        date: b.opportunity.deadline.toISOString(),
        location: `${b.opportunity.mode} (${b.opportunity.location})`,
        href: `/opportunity/${b.opportunity.slug}`,
        googleCalendarUrl: buildGoogleCalendarUrl({
          id: b.opportunity.id,
          title: `NIMBLUX Deadline: ${b.opportunity.title}`,
          description: `${b.opportunity.organization} (${b.opportunity.category})`,
          location: b.opportunity.location,
          startDate: b.opportunity.deadline,
          url: `https://www.nimblux.xyz/opportunity/${b.opportunity.slug}`,
        }),
      });
    }

    for (const r of reminders) {
      if (!r.opportunity) continue;
      eventsMap.set(`opp-deadline-${r.opportunity.id}`, {
        id: `rem-${r.opportunity.id}`,
        title: `Reminder: ${r.opportunity.title}`,
        organization: r.opportunity.organization,
        kind: "REMINDER",
        category: r.opportunity.category,
        date: r.opportunity.deadline.toISOString(),
        location: `${r.opportunity.mode} (${r.opportunity.location})`,
        href: `/opportunity/${r.opportunity.slug}`,
        googleCalendarUrl: buildGoogleCalendarUrl({
          id: r.opportunity.id,
          title: `NIMBLUX Reminder: ${r.opportunity.title}`,
          description: `Reminder set by you for ${r.opportunity.organization}`,
          location: r.opportunity.location,
          startDate: r.opportunity.deadline,
          url: `https://www.nimblux.xyz/opportunity/${r.opportunity.slug}`,
        }),
      });
    }

    for (const app of applications) {
      if (!app.opportunity) continue;
      eventsMap.set(`app-${app.id}`, {
        id: `app-${app.id}`,
        title: `Applied: ${app.opportunity.title} (${app.status})`,
        organization: app.opportunity.organization,
        kind: "APPLICATION",
        category: app.opportunity.category,
        date: (app.opportunity.decisionDate || app.opportunity.deadline).toISOString(),
        location: app.opportunity.location,
        href: `/opportunity/${app.opportunity.slug}`,
        googleCalendarUrl: buildGoogleCalendarUrl({
          id: app.id,
          title: `Application Follow-up: ${app.opportunity.title}`,
          description: `Status: ${app.status}`,
          location: app.opportunity.location,
          startDate: app.opportunity.decisionDate || app.opportunity.deadline,
          url: `https://www.nimblux.xyz/dashboard/applications`,
        }),
      });
    }

    for (const reg of registrations) {
      if (!reg.opportunity) continue;
      const evDate = reg.opportunity.startDate || reg.opportunity.deadline;
      eventsMap.set(`reg-${reg.id}`, {
        id: `reg-${reg.id}`,
        title: `Event: ${reg.opportunity.title}`,
        organization: reg.opportunity.organization,
        kind: "EVENT_REGISTRATION",
        category: reg.opportunity.category,
        date: evDate.toISOString(),
        location: reg.opportunity.location,
        href: `/opportunity/${reg.opportunity.slug}`,
        googleCalendarUrl: buildGoogleCalendarUrl({
          id: reg.id,
          title: reg.opportunity.title,
          description: `Registered event via NIMBLUX (${reg.opportunity.organization})`,
          location: reg.opportunity.location,
          startDate: evDate,
          url: `https://www.nimblux.xyz/opportunity/${reg.opportunity.slug}`,
        }),
      });
    }

    for (const hk of hackathonRegs) {
      if (!hk.hackathon) continue;
      eventsMap.set(`hk-${hk.id}`, {
        id: `hk-${hk.id}`,
        title: `Hackathon: ${hk.hackathon.title}`,
        organization: hk.hackathon.organizerName,
        kind: "HACKATHON",
        category: "hackathons",
        date: hk.hackathon.startDate.toISOString(),
        location: hk.hackathon.location || hk.hackathon.mode,
        href: `/hackathon/${hk.hackathon.slug}`,
        googleCalendarUrl: buildGoogleCalendarUrl({
          id: hk.hackathon.id,
          title: hk.hackathon.title,
          description: `NIMBLUX Hackathon hosted by ${hk.hackathon.organizerName}`,
          location: hk.hackathon.location || hk.hackathon.mode,
          startDate: hk.hackathon.startDate,
          url: `https://www.nimblux.xyz/hackathon/${hk.hackathon.slug}`,
        }),
      });
    }

    const events = Array.from(eventsMap.values()).sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    return NextResponse.json({ events });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load calendar";
    return NextResponse.json(
      { error: message },
      { status: message === "UNAUTHORIZED" ? 401 : 500 }
    );
  }
}
