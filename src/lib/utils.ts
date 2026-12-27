import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/&/g, "-and-")
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-");
}

export function formatDate(
  date: string | Date | null | undefined,
  timeZone = "Asia/Kolkata"
): string {
  if (!date) return "N/A";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "N/A";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone,
  }).format(d);
}

export function formatDateTimeIst(
  date: string | Date | null | undefined,
  timeZone = "Asia/Kolkata"
): string {
  if (!date) return "N/A";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return "N/A";
  const formatted = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
  }).format(d);
  const tzLabel = timeZone === "Asia/Kolkata" ? "IST" : timeZone;
  return `${formatted} ${tzLabel}`;
}

export interface TimelineDisplay {
  kind: "CUTOFF" | "EVENT_DATE_NO_CUTOFF" | "ROLLING" | "UNKNOWN";
  primaryLabel: string;
  primaryValue: string;
  statusBadgeText: string;
  secondaryEventText: string | null;
  hasExplicitCutoffTime: boolean;
  isUrgent: boolean;
  isClosed: boolean;
  isRolling: boolean;
  hasKnownDeadlineForCalendar: boolean;
}

export function deriveTimelineDisplay(opp: {
  slug?: string | null;
  deadline?: string | Date | null;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  deadlineTimezone?: string | null;
  description?: string | null;
  category?: string | null;
}): TimelineDisplay {
  const tz = opp.deadlineTimezone || "Asia/Kolkata";
  const desc = String(opp.description || "");
  const dl = opp.deadline ? new Date(opp.deadline) : null;
  const st = opp.startDate ? new Date(opp.startDate) : null;
  const hasValidDl = Boolean(dl && !Number.isNaN(dl.getTime()));
  const hasValidSt = Boolean(st && !Number.isNaN(st.getTime()));

  const now = new Date();
  const isClosed = hasValidDl ? dl!.getTime() < now.getTime() : false;

  const isNoCutoffMeetup =
    /no separate (?:rsvp )?cutoff|no date-specific rsvp cutoff|date shown is the event date|organizer does not publish a separate cutoff/i.test(
      desc
    );
  const isRolling = /reviewed on a rolling basis|rolling basis|rolling deadline/i.test(desc);

  // Detect whether stored timestamp has meaningful IST time (not UTC 00:00:00 placeholder)
  const rawIso = dl && hasValidDl ? dl.toISOString() : "";
  const isUtcMidnightPlaceholder = rawIso.endsWith("T00:00:00.000Z");
  const hasExplicitCutoffTime =
    Boolean(hasValidDl && !isUtcMidnightPlaceholder) || opp.slug === "nimblux-ai-quiz-from-prompts-to-predictions";

  if (isNoCutoffMeetup && hasValidDl) {
    return {
      kind: "EVENT_DATE_NO_CUTOFF",
      primaryLabel: "Event Date (RSVP cutoff unconfirmed)",
      primaryValue: formatDate(dl!, tz),
      statusBadgeText: isClosed ? "Event completed" : "RSVP cutoff not published",
      secondaryEventText: "Organizer did not publish a separate RSVP cutoff; confirm seats on official page.",
      hasExplicitCutoffTime: false,
      isUrgent: false,
      isClosed,
      isRolling: false,
      hasKnownDeadlineForCalendar: false,
    };
  }

  if (isRolling) {
    return {
      kind: "ROLLING",
      primaryLabel: hasValidDl ? "Listing Review / Window" : "Applications",
      primaryValue: hasValidDl ? `Rolling (check until ${formatDate(dl!, tz)})` : "Rolling basis",
      statusBadgeText: isClosed ? "Window ended" : "Rolling review",
      secondaryEventText: hasValidSt ? `Program starts ${formatDate(st!, tz)}` : null,
      hasExplicitCutoffTime: false,
      isUrgent: false,
      isClosed,
      isRolling: true,
      hasKnownDeadlineForCalendar: false,
    };
  }

  if (!hasValidDl) {
    return {
      kind: "UNKNOWN",
      primaryLabel: "Deadline",
      primaryValue: "Cutoff not specified",
      statusBadgeText: "Cutoff unknown",
      secondaryEventText: hasValidSt ? `Starts ${formatDate(st!, tz)}` : null,
      hasExplicitCutoffTime: false,
      isUrgent: false,
      isClosed: false,
      isRolling: false,
      hasKnownDeadlineForCalendar: false,
    };
  }

  const daysInfo = getDaysRemaining(dl!, tz);
  const formattedPrimary = hasExplicitCutoffTime
    ? formatDateTimeIst(dl!, tz)
    : `${formatDate(dl!, tz)} (${tz === "Asia/Kolkata" ? "IST" : tz})`;

  const secondaryEventText =
    hasValidSt && Math.abs(st!.getTime() - dl!.getTime()) > 60_000
      ? `Starts ${formatDateTimeIst(st!, tz).replace(/:00\s+(AM|PM)/, " $1")}`
      : null;

  return {
    kind: "CUTOFF",
    primaryLabel: "Application Cutoff",
    primaryValue: formattedPrimary,
    statusBadgeText: isClosed ? "Applications Closed" : daysInfo.text,
    secondaryEventText,
    hasExplicitCutoffTime,
    isUrgent: !isClosed && daysInfo.isUrgent,
    isClosed,
    isRolling: false,
    hasKnownDeadlineForCalendar: !isClosed,
  };
}

export function getDaysRemaining(date: string | Date | null | undefined, timeZone = "Asia/Kolkata"): {
  days: number;
  text: string;
  isUrgent: boolean;
  isExpired: boolean;
} {
  if (!date) {
    return { days: 0, text: "No deadline", isUrgent: false, isExpired: false };
  }
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diffMs = d.getTime() - now.getTime();
  if (diffMs < 0) {
    return { days: -1, text: "Closed", isUrgent: false, isExpired: true };
  }
  // Count calendar dates in the displayed time zone, even across midnight or DST.
  if (!Number.isFinite(diffMs)) {
    return { days: 0, text: "No deadline", isUrgent: false, isExpired: false };
  }
  const formatter = new Intl.DateTimeFormat("en-US", {
    year: "numeric", month: "numeric", day: "numeric", timeZone,
  });
  const dayNumber = (value: Date) => {
    const parts = formatter.formatToParts(value);
    const part = (key: string) => Number(parts.find((p) => p.type === key)?.value);
    return Date.UTC(part("year"), part("month") - 1, part("day")) / 86400000;
  };
  const days = dayNumber(d) - dayNumber(now);
  if (days <= 1) {
    return { days, text: days === 0 ? "Closes today" : "Closes tomorrow", isUrgent: true, isExpired: false };
  }
  if (days <= 3) {
    return { days, text: `${days} days left`, isUrgent: true, isExpired: false };
  }
  return { days, text: `${days}d remaining`, isUrgent: false, isExpired: false };
}

export function getWorkModeBadge(mode: string): {
  label: string;
  className: string;
} {
  switch (mode?.toUpperCase()) {
    case "REMOTE":
      return {
        label: "Remote",
        className: "bg-forest-500/10 text-forest-300 border border-forest-500/20",
      };
    case "HYBRID":
      return {
        label: "Hybrid",
        className: "bg-sage-500/10 text-sage-300 border border-sage-500/20",
      };
    case "ONSITE":
    default:
      return {
        label: "On-site",
        className: "bg-stone-500/10 text-stone-300 border border-stone-500/20",
      };
  }
}

export function getStatusBadge(status: string): {
  label: string;
  className: string;
  dotColor: string;
} {
  switch (status?.toUpperCase()) {
    case "APPROVED":
      return {
        label: "Published",
        className: "bg-forest-500/10 text-forest-300 border border-forest-500/20",
        dotColor: "bg-forest-400",
      };
    case "REJECTED":
      return {
        label: "Revision Requested",
        className: "bg-rose-500/10 text-rose-300 border border-rose-500/20",
        dotColor: "bg-rose-400",
      };
    case "PENDING":
    default:
      return {
        label: "Under Review",
        className: "bg-bronze-500/10 text-bronze-300 border border-bronze-500/20",
        dotColor: "bg-bronze-400",
      };
  }
}

export function getApplicationStageBadge(stage: string): {
  label: string;
  className: string;
  dotColor: string;
} {
  switch (stage?.toUpperCase()) {
    case "SELECTED":
      return {
        label: "Selected / Offered",
        className: "bg-forest-500/20 text-forest-300 border border-forest-500/40",
        dotColor: "bg-forest-400",
      };
    case "INTERVIEW":
      return {
        label: "Interview",
        className: "bg-amber-500/20 text-amber-300 border border-amber-500/40",
        dotColor: "bg-amber-400",
      };
    case "SHORTLISTED":
      return {
        label: "Shortlisted",
        className: "bg-sage-500/20 text-sage-300 border border-sage-500/40",
        dotColor: "bg-sage-400",
      };
    case "UNDER_REVIEW":
      return {
        label: "Under Review",
        className: "bg-bronze-500/20 text-bronze-300 border border-bronze-500/40",
        dotColor: "bg-bronze-400",
      };
    case "REJECTED":
      return {
        label: "Not Selected",
        className: "bg-rose-500/20 text-rose-300 border border-rose-500/40",
        dotColor: "bg-rose-400",
      };
    case "SUBMITTED":
    default:
      return {
        label: "Applied",
        className: "bg-charcoal-800 text-ivory-300 border border-charcoal-700",
        dotColor: "bg-ivory-400",
      };
  }
}

export function getRegistrationStatusBadge(status: string): {
  label: string;
  className: string;
  dotColor: string;
} {
  switch (status?.toUpperCase()) {
    case "ATTENDED":
      return {
        label: "Attended",
        className: "bg-forest-500/20 text-forest-300 border border-forest-500/40",
        dotColor: "bg-forest-400",
      };
    case "CANCELLED":
      return {
        label: "Cancelled",
        className: "bg-rose-500/20 text-rose-300 border border-rose-500/40",
        dotColor: "bg-rose-400",
      };
    case "WAITLIST":
      return {
        label: "Waitlisted",
        className: "bg-amber-500/20 text-amber-300 border border-amber-500/40",
        dotColor: "bg-amber-400",
      };
    case "REGISTERED":
    default:
      return {
        label: "Confirmed",
        className: "bg-forest-500/15 text-forest-300 border border-forest-500/30",
        dotColor: "bg-forest-400",
      };
  }
}

