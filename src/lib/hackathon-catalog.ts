import type { HackathonCardData } from "@/components/cards/HackathonCard";
import type { OpportunityCardData } from "@/components/cards/OpportunityCard";

export type NativeHackathonListing = Omit<HackathonCardData, "regEndDate" | "startDate" | "endDate"> & {
  regStartDate: string;
  regEndDate: string;
  startDate: string;
  endDate: string;
  isRegistrationOpen: boolean;
  tracks?: string[];
};

export type ExternalHackathonListing = OpportunityCardData & {
  openingDate?: string | Date | null;
};

type Entry = { source: "native"; data: NativeHackathonListing } |
  { source: "external"; data: ExternalHackathonListing };

type Filters = {
  query: string;
  mode: string;
  onlyOpen: boolean;
  onlyPrize: boolean;
  sort: string;
};

const wordSeparators = new RegExp("[^\\p{L}\\p{N}]+", "gu");
const key = (value: string) => value.normalize("NFKC").toLowerCase().replace(wordSeparators, " ").trim();

function mode(value: string) {
  switch (value.toLowerCase()) {
    case "remote": case "virtual": case "online": return "online";
    case "onsite": case "on-site": case "offline": case "in-person": return "offline";
    default: return value.toLowerCase();
  }
}

function timestamp(value?: string | Date | null) {
  if (!value) return null;
  const number = typeof value === "string" ? Date.parse(value) : value.getTime();
  return Number.isFinite(number) ? number : null;
}

function deadline(entry: Entry) {
  return timestamp(entry.source === "native" ? entry.data.regEndDate : entry.data.deadline);
}

export function isHackathonRegistrationOpen(entry: Entry, now: number) {
  const cutoff = deadline(entry);
  if (cutoff === null || cutoff < now) return false;
  if (entry.source === "external") {
    const opens = timestamp(entry.data.openingDate);
    const ends = timestamp(entry.data.endDate);
    return (opens === null || opens <= now) && (ends === null || ends >= now);
  }
  const event = entry.data;
  const opens = timestamp(event.regStartDate);
  const ends = timestamp(event.endDate);
  return event.isRegistrationOpen && event.status !== "COMPLETED" &&
    opens !== null && opens <= now && ends !== null && ends >= now;
}

export function filterHackathonCatalog(
  native: NativeHackathonListing[],
  external: ExternalHackathonListing[],
  filters: Filters,
  now: number,
): Entry[] {
  // Different providers may reuse an event name. Only collapse exact title + host matches.
  const identity = (title: string, host: string) => JSON.stringify([key(title), key(host)]);
  const nativeKeys = new Set(native
    .filter((data) => isHackathonRegistrationOpen({ source: "native", data }, now))
    .map((event) => identity(event.title, event.organizerName)));
  const externalKeys = new Set<string>();
  const entries: Entry[] = native.map((data) => ({ source: "native", data }));
  for (const data of external) {
    const identityKey = identity(data.title, data.organization);
    if (nativeKeys.has(identityKey) || externalKeys.has(identityKey)) continue;
    externalKeys.add(identityKey);
    entries.push({ source: "external", data });
  }

  const terms = key(filters.query).split(/\s+/).filter(Boolean);
  const chronological = (a: Entry, b: Entry) =>
    (deadline(a) ?? Number.MAX_SAFE_INTEGER) - (deadline(b) ?? Number.MAX_SAFE_INTEGER);
  const start = (entry: Entry) => timestamp(entry.data.startDate);
  const popular = (entry: Entry) =>
    entry.source === "native" ? entry.data.registrationCount || 0 : entry.data.clicksCount || 0;

  return entries.filter((entry) => {
    const event = entry.data;
    if (filters.mode !== "all" && mode(event.mode) !== filters.mode) return false;
    if (filters.onlyOpen && !isHackathonRegistrationOpen(entry, now)) return false;
    if (filters.onlyPrize && !(event.hasPrizePool || event.totalPrizePool?.trim())) return false;
    const fields = entry.source === "native"
      ? [entry.data.organizerName, entry.data.tagline, entry.data.shortDescription, ...(entry.data.tracks ?? [])]
      : [entry.data.organization, entry.data.skills, entry.data.description];
    const text = key([event.title, event.location, ...fields].filter(Boolean).join(" "));
    return terms.every((term) => text.includes(term));
  }).sort((a, b) => {
    const aOpen = isHackathonRegistrationOpen(a, now);
    const bOpen = isHackathonRegistrationOpen(b, now);
    // Closed archives must not hide open events in the default view or the deadline view.
    if (["openFirst", "deadline"].includes(filters.sort)) {
      if (aOpen !== bOpen) return aOpen ? -1 : 1;
      if (aOpen || filters.sort === "deadline") return chronological(a, b);
    }
    if (filters.sort === "startDate") {
      return (start(a) ?? Number.MAX_SAFE_INTEGER) - (start(b) ?? Number.MAX_SAFE_INTEGER);
    }
    if (filters.sort === "featured") return Number(Boolean(b.data.featured)) - Number(Boolean(a.data.featured));
    if (filters.sort === "popular") return popular(b) - popular(a);
    return (start(b) ?? deadline(b) ?? 0) - (start(a) ?? deadline(a) ?? 0);
  });
}
