/**
 * Calendar export helpers (.ics RFC 5545 + Google Calendar URLs).
 */

export interface CalendarEventInput {
  id: string;
  title: string;
  description?: string;
  location?: string;
  startDate: Date | string;
  endDate?: Date | string | null;
  url?: string;
}

function formatIcsUtc(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export function buildIcsContent(events: CalendarEventInput[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NIMBLUX//Student Opportunity Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  for (const ev of events) {
    const start = new Date(ev.startDate);
    if (Number.isNaN(start.getTime())) continue;
    const end = ev.endDate ? new Date(ev.endDate) : new Date(start.getTime() + 60 * 60 * 1000);
    const validEnd = Number.isNaN(end.getTime()) ? new Date(start.getTime() + 60 * 60 * 1000) : end;

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:nimblux-${ev.id}@nimblux.xyz`);
    lines.push(`DTSTAMP:${formatIcsUtc(new Date())}`);
    lines.push(`DTSTART:${formatIcsUtc(start)}`);
    lines.push(`DTEND:${formatIcsUtc(validEnd)}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    if (ev.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(ev.description.slice(0, 600))}`);
    }
    if (ev.location) {
      lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
    }
    if (ev.url) {
      lines.push(`URL:${ev.url}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function buildGoogleCalendarUrl(ev: CalendarEventInput): string {
  const start = new Date(ev.startDate);
  const validStart = Number.isNaN(start.getTime()) ? new Date() : start;
  const end = ev.endDate ? new Date(ev.endDate) : new Date(validStart.getTime() + 60 * 60 * 1000);
  const validEnd = Number.isNaN(end.getTime()) ? new Date(validStart.getTime() + 60 * 60 * 1000) : end;

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.title,
    dates: `${formatIcsUtc(validStart)}/${formatIcsUtc(validEnd)}`,
    details: `${ev.description || "Opportunity deadline via NIMBLUX"}${ev.url ? `\n\nLink: ${ev.url}` : ""}`,
    location: ev.location || "Online / NIMBLUX",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
