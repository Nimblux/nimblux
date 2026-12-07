/**
 * Pure compensation & registration-fee semantics for NIMBLUX 2.0.
 * Never classifies missing compensation as Unpaid, and strictly separates
 * Registration Fee (entry cost) from Compensation (stipend / salary / prize).
 */

export type CompensationType = "PAID" | "UNPAID" | "NOT_DISCLOSED";
export type FeeType = "FREE" | "PAID" | "NOT_DISCLOSED";
export type PayKind =
  | "FIXED"
  | "RANGE"
  | "CONSOLIDATED"
  | "PERFORMANCE_BASED"
  | "UNPAID"
  | "PAID_AMOUNT_NOT_DISCLOSED"
  | "NOT_DISCLOSED";

export interface OpportunityFinancialInput {
  stipend?: string | null;
  salary?: string | null;
  registrationFee?: string | null;
  isPaid?: boolean | null;
  price?: string | null;
  currency?: string | null;
  minCompensation?: number | null;
  maxCompensation?: number | null;
  hasPrizePool?: boolean | null;
  totalPrizePool?: string | null;
  prizeCurrency?: string | null;
  compensationType?: string | null;
  feeType?: string | null;
  category?: string | null;
  opportunityType?: string | null;
  curriculum?: string | null;
  instructor?: string | null;
  benefits?: string | null;
  requirements?: string | null;
  description?: string | null;
  organization?: string | null;
  sourceName?: string | null;
  officialSourceUrl?: string | null;
  verified?: boolean | null;
  isExternal?: boolean | null;
}

export interface DerivedFinancialBadges {
  compensationType: CompensationType;
  payKind: PayKind;
  compensationLabel: string;
  compensationAmount: string | null;
  compensationCurrency: string | null;
  compensationCadence: string | null;
  compensationConditions: string | null;
  feeType: FeeType;
  feeLabel: string;
  feeAmount: string | null;
  prizeLabel: string | null;
  isCourseCompleteForFeature: boolean;
}

function cleanText(val?: string | null): string {
  return typeof val === "string" ? val.trim() : "";
}

const UNDISCLOSED_TEXT_RE =
  /^(?:not[- ]?disclos(?:ed|er)|undisclosed|unknown|tbd|tba|n\/?a|na|varies|none|not specified|not stated|fee not (?:listed|published|announced|confirmed|disclosed)(?:\s+by\s+organizer)?|check (?:with )?(?:the )?organi[sz]er)$/i;
const FREE_TEXT_RE = /^(?:free(?:\s+(?:entry|registration|to attend))?|0|rs\.?\s*0|inr\s*0|₹\s*0|\$\s*0|none|no fee)$/i;
const EXPLICIT_FREE_DESCRIPTION_RE =
  /\b(?:free entry|free registration|free admission|free to attend|no registration fee|no entry fee|admission is free|at no cost)\b/i;
const NO_FEE_DISCLOSED_IN_TEXT_RE =
  /\b(?:organizer does not (?:state|specify|publish) a fee|does not state a fee|no fee is stated|fee (?:is )?(?:not|isn't) (?:stated|disclosed|specified|listed|confirmed)|check (?:with )?(?:the )?organi[sz]er(?:'s)? checkout|confirm fees with|for fee categories)\b/i;
const PERFORMANCE_TEXT_RE = /\b(?:performance[- ]?based|commission|incentive[- ]?based|stipend based on performance)\b/i;
const CONSOLIDATED_TEXT_RE = /\bconsolidated\b/i;
const PAID_AMOUNT_NOT_STATED_RE = /\b(?:amount not stated|amount not published|amount undisclosed|fellowship provided;\s*amount not stated)\b/i;
const REGISTRATION_CATEGORIES = new Set(["courses", "events", "workshops", "conferences", "webinars", "hackathons", "competitions"]);
const EVENT_LIKE_CATEGORIES = new Set(["events", "workshops", "conferences", "webinars"]);

export function formatMoneyWithCurrency(raw: string, currency?: string | null): string {
  const trimmed = cleanText(raw);
  if (!trimmed) return "";
  if (FREE_TEXT_RE.test(trimmed)) return "Free";
  if (/[₹$€£]|INR|USD|EUR|GBP|Rs\.?/i.test(trimmed)) return trimmed;
  if (/^\d[\d,.]*(?:\s*-\s*\d[\d,.]*)?$/.test(trimmed)) {
    const code = (currency || "INR").toUpperCase();
    const symbol = code === "USD" ? "$" : code === "EUR" ? "€" : code === "GBP" ? "£" : "₹";
    return `${symbol}${trimmed}`;
  }
  return trimmed;
}

function extractCurrencyCode(raw: string, fallbackCurrency?: string | null): string | null {
  if (/₹|\bINR\b|\bRs\.?/i.test(raw)) return "INR";
  if (/\$|\bUSD\b/i.test(raw)) return "USD";
  if (/€|\bEUR\b/i.test(raw)) return "EUR";
  if (/£|\bGBP\b/i.test(raw)) return "GBP";
  return fallbackCurrency ? fallbackCurrency.toUpperCase() : null;
}

function extractCadence(raw: string): string | null {
  if (/\/\s*mo(?:nth)?\b|\bper\s+month\b|\bpm\b/i.test(raw)) return "month";
  if (/\/\s*(?:yr|year|annum)\b|\bper\s+(?:year|annum)\b|\blpa\b/i.test(raw)) return "year";
  if (CONSOLIDATED_TEXT_RE.test(raw)) return "consolidated";
  if (/\/\s*week\b|\bper\s+week\b/i.test(raw)) return "week";
  return null;
}

export function isCourseEligibleForFeaturing(input: OpportunityFinancialInput): boolean {
  if (cleanText(input.category).toLowerCase() !== "courses") return true;
  const derivedFee = inferFeeType(input);
  const rawPrice = cleanText(input.price);
  const parsedPrice = parseFloat(rawPrice.replace(/[^0-9.]/g, ""));
  const hasPaidPrice = derivedFee === "PAID" || input.isPaid === true || (Number.isFinite(parsedPrice) && parsedPrice > 0);
  if (!hasPaidPrice) return true;

  const hasVerifiedHost = Boolean(cleanText(input.organization) && (cleanText(input.instructor) || cleanText(input.sourceName) || cleanText(input.officialSourceUrl)));
  const hasCurrency = Boolean(cleanText(input.currency) || /[₹$€£]|INR|USD|EUR|GBP/i.test(rawPrice));
  const hasSyllabus = Boolean(cleanText(input.curriculum).length >= 20);
  const hasOutcomesOrTerms = Boolean(
    cleanText(input.benefits).length >= 20 ||
      cleanText(input.requirements).length >= 20 ||
      cleanText(input.description).length >= 80
  );
  return hasVerifiedHost && hasCurrency && hasSyllabus && hasOutcomesOrTerms;
}

export function inferCompensationType(input: OpportunityFinancialInput): CompensationType {
  const stipend = cleanText(input.stipend);
  const salary = cleanText(input.salary);
  const combined = `${stipend} ${salary}`.trim();

  if (/\bunpaid\b|\bvoluntary\b|\bno stipend\b/i.test(combined)) {
    return "UNPAID";
  }

  // If explicit salary/stipend says Not-Disclosed / Not Discloser / TBD / NA,
  // never trust a stale stored "PAID" value.
  const hasRealStipend = Boolean(stipend && stipend !== "0" && !UNDISCLOSED_TEXT_RE.test(stipend));
  const hasRealSalary = Boolean(salary && salary !== "0" && !UNDISCLOSED_TEXT_RE.test(salary));
  const hasTextualUndisclosed = Boolean(
    (stipend && UNDISCLOSED_TEXT_RE.test(stipend)) ||
      (salary && UNDISCLOSED_TEXT_RE.test(salary))
  );

  if (hasTextualUndisclosed && !hasRealStipend && !hasRealSalary) {
    return "NOT_DISCLOSED";
  }

  if (
    hasRealStipend ||
    hasRealSalary ||
    (typeof input.minCompensation === "number" && input.minCompensation > 0) ||
    (typeof input.maxCompensation === "number" && input.maxCompensation > 0)
  ) {
    return "PAID";
  }

  if (stipend === "0" && !input.hasPrizePool) {
    const cat = (input.category || input.opportunityType || "").toLowerCase();
    if (cat.includes("intern") || cat.includes("job") || cat.includes("apprentice")) {
      return "UNPAID";
    }
  }

  if (
    input.compensationType === "PAID" ||
    input.compensationType === "UNPAID"
  ) {
    return input.compensationType;
  }

  return "NOT_DISCLOSED";
}

export function inferFeeType(input: OpportunityFinancialInput): FeeType {
  const rawPrice = cleanText(input.price);
  const numericPrice = rawPrice ? parseFloat(rawPrice.replace(/[^0-9.]/g, "")) : NaN;
  const hasPositiveCoursePrice = Number.isFinite(numericPrice) && numericPrice > 0;

  if (hasPositiveCoursePrice) {
    return "PAID";
  }

  const categoryLower = cleanText(input.category || input.opportunityType).toLowerCase();
  const desc = cleanText(input.description);
  const fee = cleanText(input.registrationFee);
  const hasMonetaryReward = Boolean(cleanText(input.stipend) || cleanText(input.salary) || input.hasPrizePool);

  if (fee) {
    if (UNDISCLOSED_TEXT_RE.test(fee) || /not disclosed|not confirmed|not listed|tbd|varies/i.test(fee)) {
      return "NOT_DISCLOSED";
    }
    if (FREE_TEXT_RE.test(fee) || /^free\b/i.test(fee)) {
      if (input.isPaid === true && (!hasMonetaryReward || REGISTRATION_CATEGORIES.has(categoryLower))) {
        return "PAID";
      }
      if (NO_FEE_DISCLOSED_IN_TEXT_RE.test(desc) && rawPrice.toLowerCase() !== "free" && fee.toLowerCase() !== "free entry") {
        return "NOT_DISCLOSED";
      }
      // Legacy schema default ("Free") on external events/workshops/conferences without
      // an explicit "Free entry", explicit Free price, or free confirmation in copy
      // must remain neutral ("Fee not disclosed") rather than claiming free registration.
      if (
        input.isExternal === true &&
        EVENT_LIKE_CATEGORIES.has(categoryLower) &&
        fee.toLowerCase() === "free" &&
        rawPrice.toLowerCase() !== "free" &&
        !EXPLICIT_FREE_DESCRIPTION_RE.test(desc)
      ) {
        return "NOT_DISCLOSED";
      }
      return "FREE";
    }
    return "PAID";
  }

  if (rawPrice.toLowerCase() === "free") {
    return input.isPaid === true && REGISTRATION_CATEGORIES.has(categoryLower) ? "PAID" : "FREE";
  }

  if (input.feeType === "PAID") {
    return "PAID";
  }

  if (input.isPaid === true) {
    return hasMonetaryReward && !REGISTRATION_CATEGORIES.has(categoryLower) ? "NOT_DISCLOSED" : "PAID";
  }

  // Missing/absent registrationFee & price must never trust a stale "FREE" flag
  return "NOT_DISCLOSED";
}

export function inferPayKind(
  input: OpportunityFinancialInput,
  compensationType: CompensationType
): PayKind {
  if (compensationType === "UNPAID") return "UNPAID";
  if (compensationType === "NOT_DISCLOSED") return "NOT_DISCLOSED";

  const rawComp = cleanText(input.stipend) || cleanText(input.salary);
  if (!rawComp) {
    if (
      typeof input.minCompensation === "number" &&
      typeof input.maxCompensation === "number" &&
      input.maxCompensation > input.minCompensation
    ) {
      return "RANGE";
    }
    return "FIXED";
  }

  if (PAID_AMOUNT_NOT_STATED_RE.test(rawComp)) return "PAID_AMOUNT_NOT_DISCLOSED";
  if (PERFORMANCE_TEXT_RE.test(rawComp)) return "PERFORMANCE_BASED";
  if (CONSOLIDATED_TEXT_RE.test(rawComp)) return "CONSOLIDATED";
  if (
    /\d\s*(?:[-–—]|\bto\b)\s*(?:₹|\$|€|£|INR|USD|Rs\.?)?\s*\d|;\s*|\bup\s+to\b/i.test(rawComp) ||
    (typeof input.minCompensation === "number" &&
      typeof input.maxCompensation === "number" &&
      input.maxCompensation > input.minCompensation)
  ) {
    return "RANGE";
  }
  return "FIXED";
}

export function deriveFinancialDisplay(input: OpportunityFinancialInput): DerivedFinancialBadges {
  const compensationType = inferCompensationType(input);
  const payKind = inferPayKind(input, compensationType);
  const feeType = inferFeeType(input);

  const rawComp = cleanText(input.stipend) || cleanText(input.salary);
  let compensationLabel = "Compensation not disclosed";
  let compensationAmount: string | null = null;
  let compensationCurrency: string | null = null;
  let compensationCadence: string | null = null;
  let compensationConditions: string | null = null;

  if (compensationType === "PAID") {
    if (rawComp) {
      const formattedComp = formatMoneyWithCurrency(rawComp, input.currency || "INR");
      compensationLabel = formattedComp;
      compensationAmount = formattedComp;
      compensationCurrency = extractCurrencyCode(formattedComp, input.currency);
      compensationCadence = extractCadence(formattedComp);
      const parenMatch = formattedComp.match(/\(([^)]+)\)/);
      const hraMatch = formattedComp.match(
        /\bplus\s+(?:applicable\s+|\d+%\s*)?HRA\b|\+\s*(?:applicable\s+|\d+%\s*)?HRA\b/i
      );
      if (parenMatch) {
        compensationConditions = parenMatch[1];
      } else if (hraMatch) {
        compensationConditions = hraMatch[0].replace(/^\+\s*/, "plus ");
      }
    } else if (typeof input.minCompensation === "number" && input.minCompensation > 0) {
      const sym = (input.currency || "INR").toUpperCase() === "USD" ? "$" : "₹";
      const range =
        input.maxCompensation && input.maxCompensation > input.minCompensation
          ? `${sym}${input.minCompensation.toLocaleString("en-IN")} – ${sym}${input.maxCompensation.toLocaleString("en-IN")}`
          : `${sym}${input.minCompensation.toLocaleString("en-IN")}+`;
      compensationLabel = range;
      compensationAmount = range;
      compensationCurrency = (input.currency || "INR").toUpperCase();
    } else {
      compensationLabel = "Paid opportunity";
    }
  } else if (compensationType === "UNPAID") {
    compensationLabel = "Unpaid";
    compensationConditions = rawComp && rawComp.toLowerCase() !== "unpaid" ? rawComp : null;
  }

  const rawPrice = cleanText(input.price);
  const rawFee = cleanText(input.registrationFee);
  let feeLabel = "Fee not disclosed";
  let feeAmount: string | null = null;

  if (feeType === "FREE") {
    feeLabel = "Free registration";
    feeAmount = "Free";
  } else if (feeType === "PAID") {
    const preferredRaw =
      rawPrice && !FREE_TEXT_RE.test(rawPrice) && !UNDISCLOSED_TEXT_RE.test(rawPrice)
        ? rawPrice
        : rawFee && !FREE_TEXT_RE.test(rawFee) && !UNDISCLOSED_TEXT_RE.test(rawFee)
        ? rawFee
        : "";
    const formattedFee = preferredRaw ? formatMoneyWithCurrency(preferredRaw, input.currency || "INR") : "";
    feeLabel = formattedFee ? `Fee: ${formattedFee}` : "Paid registration";
    feeAmount = formattedFee || "Paid";
  }

  const prizeRaw = cleanText(input.totalPrizePool);
  const prizeLabel =
    input.hasPrizePool && prizeRaw
      ? `${input.prizeCurrency || "INR"} ${prizeRaw} Pool`
      : input.hasPrizePool
      ? "Prize Pool Available"
      : null;

  return {
    compensationType,
    payKind,
    compensationLabel,
    compensationAmount,
    compensationCurrency,
    compensationCadence,
    compensationConditions,
    feeType,
    feeLabel,
    feeAmount,
    prizeLabel,
    isCourseCompleteForFeature: isCourseEligibleForFeaturing(input),
  };
}
