import type { Prisma } from "@prisma/client";

const FREE = /^(free(?: entry| registration| to attend)?|no (?:registration |entry )?fee|(?:₹|inr\s*|rs\.?\s*)?0(?:\.00)?)$/i;
const UNKNOWN = /^(?:fee not (?:listed|published|announced|confirmed)|check (?:with )?(?:the )?organi[sz]er|not disclosed|tba|n\/?a)$/i;
const PAID = /(?:₹|\bINR\s*|\bRs\.?\s*|\$|€|£)\s*[1-9]|^\d*[1-9]\d*(?:\.\d+)?$|\bpaid (?:entry|registration|ticket)\b/i;
const moneyFields = { not: null };
export function registrationFeeInput(value: unknown, legacyPaid = false) {
  const fee = typeof value === "string" ? value.trim() : "";
  if (!fee || UNKNOWN.test(fee)) return { registrationFee: null, isPaid: legacyPaid };
  if (FREE.test(fee)) return { registrationFee: "Free entry", isPaid: false };
  return { registrationFee: fee, isPaid: legacyPaid || PAID.test(fee) };
}
export function registrationFeeDisplay(o: { registrationFee?: string | null; price?: string | null; currency?: string | null; isPaid?: boolean; isExternal?: boolean }) {
  const fee = o.registrationFee?.trim();
  const price = o.price?.trim();
  const raw = price && !UNKNOWN.test(price) ? price : fee;
  if (!raw || UNKNOWN.test(raw)) return o.isPaid ? "Paid entry" : "Fee not listed";
  if (FREE.test(raw)) {
    if (o.isPaid) return "Paid entry";
    // The legacy external import default was "Free", even if no fee was collected.
    if (o.isExternal && !price && raw.toLowerCase() === "free") return "Fee not confirmed";
    return "Free entry";
  }
  if (/^\d[\d,.]*(?:\s*-\s*\d[\d,.]*)?$/.test(raw)) {
    const code = (o.currency || "INR").toUpperCase();
    const sym = code === "USD" ? "$" : code === "EUR" ? "€" : code === "GBP" ? "£" : "₹";
    return `${sym}${raw}`;
  }
  return raw;
}
export function feeWhere(kind: "free" | "paid"): Prisma.OpportunityWhereInput {
  return kind === "paid" ? { isPaid: true } : {
    isPaid: false,
    AND: [
      { OR: [
        { registrationFee: { equals: "Free entry", mode: "insensitive" } },
        { isExternal: false, registrationFee: { equals: "Free", mode: "insensitive" } },
        { price: { equals: "Free", mode: "insensitive" } },
      ] },
      { OR: [{ price: null }, { price: { equals: "Free", mode: "insensitive" } }, { price: "" }] },
    ],
  };
}
export function compensationWhere(kind: "paid" | "unpaid"): Prisma.OpportunityWhereInput {
  const nonPayment = ["", "unpaid", "not listed", "not disclosed", "no stipend", "volunteer", "negotiable", "competitive"];
  const field = { ...moneyFields, notIn: nonPayment, mode: "insensitive" as const };
  return {
    category: { in: ["jobs","internships","fellowships","volunteering","campus-opportunities"] },
    OR: kind === "paid" ? [{ stipend: field }, { salary: field }] : [
      { stipend: { in: ["unpaid","no stipend","volunteer"], mode: "insensitive" } },
      { salary: { in: ["unpaid","volunteer"], mode: "insensitive" } },
      { category: "volunteering", stipend: null, salary: null },
    ],
  };
}
