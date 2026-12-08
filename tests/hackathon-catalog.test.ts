import { describe, expect, it } from "vitest";
import {
  filterHackathonCatalog,
  type ExternalHackathonListing,
  type NativeHackathonListing,
} from "../src/lib/hackathon-catalog";

const now = Date.parse("2026-12-08T15:30:00Z");
const options = { query: "", mode: "all", onlyOpen: false, onlyPrize: false, sort: "openFirst" };

function native(overrides: Partial<NativeHackathonListing> = {}): NativeHackathonListing {
  return {
    id: "native", title: "InnovaThon", slug: "innovathon", shortDescription: "Build a prototype",
    organizerName: "NIMBLUX", mode: "HYBRID", location: "Agra",
    regStartDate: "2026-10-20", regEndDate: "2026-11-15", startDate: "2026-11-28",
    endDate: "2026-11-29", submissionDeadline: "2026-11-28",
    status: "COMPLETED", isRegistrationOpen: false, prizeCurrency: "INR", hasPrizePool: true,
    ...overrides,
  };
}

function external(overrides: Partial<ExternalHackathonListing> = {}): ExternalHackathonListing {
  return {
    id: "external", title: "Twilio Voice AI Hackathon", slug: "twilio-voice-ai-hackathon-2026",
    description: "Prototype a voice agent", category: "hackathons", organization: "Twilio", mode: "REMOTE",
    location: "Remote", skills: "AI Agents, Twilio", applicationUrl: "https://twilio.devpost.com/",
    deadline: "2027-01-26T01:00:00Z", isExternal: true, ...overrides,
  };
}

describe("Hackathons catalog", () => {
  it("shows open external results before closed native events and does not cap discovery to the first 12", () => {
    const other = Array.from({ length: 15 }, (_, i) => external({
      id: `other-${i}`, title: `Other hackathon ${i}`, deadline: "2026-12-18",
    }));
    const rows = filterHackathonCatalog([native()], [...other, external()], options, now);
    expect(rows).toHaveLength(17);
    expect(rows.at(-2)?.data.slug).toBe("twilio-voice-ai-hackathon-2026");
    expect(rows.at(-1)?.data.slug).toBe("innovathon");
  });

  it("searches titles, organizer and skill keywords while combining online, open and prize filters", () => {
    const rows = filterHackathonCatalog([native()], [
      external({ hasPrizePool: true }),
      external({ id: "no-prize", title: "Another Twilio event" }),
      external({ id: "closed", title: "Closed Twilio event", hasPrizePool: true, deadline: "2026-12-07" }),
      external({ id: "offline", title: "Onsite Twilio event", mode: "ONSITE", hasPrizePool: true }),
    ], { ...options, query: "  twilio  AI agents ", mode: "online", onlyOpen: true, onlyPrize: true }, now);
    expect(rows.map((row) => row.data.id)).toEqual(["external"]);
  });

  it("excludes future openings and disabled native registration from the open filter", () => {
    const rows = filterHackathonCatalog([
      native({ status: "APPROVED", regEndDate: "2026-12-20", endDate: "2026-12-21" }),
    ], [external({ openingDate: "2026-12-09" })], { ...options, onlyOpen: true }, now);
    expect(rows).toEqual([]);
  });

  it("does not hide an open external listing behind a closed native event with the same title", () => {
    const rows = filterHackathonCatalog([native({
      title: "Twilio Voice AI Hackathon", organizerName: "Twilio",
    })], [external()], { ...options, onlyOpen: true }, now);
    expect(rows.map((row) => row.source)).toEqual(["external"]);
  });

  it("collapses exact title and host overlaps but preserves distinct hosts", () => {
    const rows = filterHackathonCatalog([native({
      title: "Twilio Voice AI Hackathon", organizerName: "Twilio", status: "PUBLISHED", isRegistrationOpen: true,
      regEndDate: "2027-01-10", endDate: "2027-01-11",
    })], [external(), external({ id: "distinct", organization: "Other organizer" })], options, now);
    expect(rows.map((row) => row.data.id)).toEqual(["native", "distinct"]);
  });
});
