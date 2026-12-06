/**
 * Pure compensation & registration-fee semantics for NIMBLUX 2.0.
 * Never classifies missing compensation as Unpaid, and strictly separates
 * Registration Fee (entry cost) from Compensation (stipend / salary / prize).
 */

export type CompensationType = "PAID" | "UNPAID" | "NOT_DISCLOSED";
export type FeeType = "FREE" | "PAID" | "NOT_DISCLOSED";

export interface OpportunityFinancialInput {
  stipend?: string | null;
  salary?: string | null;
  registrationFee?: string | null;
  isPaid?: boolean | null;
  minCompensation?: number | null;
  maxCompensation?: number | null;
  hasPrizePool?: boolean | null;
  totalPrizePool?: string | null;
  prizeCurrency?: string | null;
  compensationType?: string | null;
  feeType?: string | null;
  category?: string | null;
  opportunityType?: string | null;
}

export interface DerivedFinancialBadges {
  compensationType: CompensationType;
  compensationLabel: string;
  compensationAmount: string | null;
  feeType: FeeType;
  feeLabel: string;
  feeAmount: string | null;
  prizeLabel: string | null;
}

function cleanText(val?: string | null): string {
  return typeof val === "string" ? val.trim() : "";
}

export function inferCompensationType(input: OpportunityFinancialInput): CompensationType {
  if (
    input.compensationType === "PAID" ||
    input.compensationType === "UNPAID" ||
    input.compensationType === "NOT_DISCLOSED"
  ) {
    // Only trust stored override if not defaulting silently when real stipend/salary exists
    if (input.compensationType !== "NOT_DISCLOSED") {
      return input.compensationType;
    }
  }

  const stipend = cleanText(input.stipend);
  const salary = cleanText(input.salary);
  const combined = `${stipend} ${salary}`.toLowerCase();

  if (/\bunpaid\b|\bvoluntary\b|\bno stipend\b/.test(combined)) {
    return "UNPAID";
  }

  if (
    (stipend && stipend !== "0" && !/not disclosed|n\/a|na|tbd|varies/i.test(stipend)) ||
    (salary && salary !== "0" && !/not disclosed|n\/a|na|tbd|varies/i.test(salary)) ||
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

  return "NOT_DISCLOSED";
}

export function inferFeeType(input: OpportunityFinancialInput): FeeType {
  if (input.feeType === "FREE" || input.feeType === "PAID" || input.feeType === "NOT_DISCLOSED") {
    if (input.feeType !== "NOT_DISCLOSED") {
      return input.feeType;
    }
  }

  const fee = cleanText(input.registrationFee);
  if (fee) {
    if (/^(free|0|rs\.?\s*0|₹\s*0|\$\s*0|none|no fee)$/i.test(fee) || /^free\b/i.test(fee)) {
      return "FREE";
    }
    if (/not disclosed|tbd|varies/i.test(fee)) {
      return "NOT_DISCLOSED";
    }
    return "PAID";
  }

  if (input.isPaid === true) {
    // Only infer PAID fee when there isn't a salary/stipend claiming isPaid incorrectly
    const hasMonetaryReward = Boolean(cleanText(input.stipend) || cleanText(input.salary) || input.hasPrizePool);
    return hasMonetaryReward ? "NOT_DISCLOSED" : "PAID";
  }

  return "NOT_DISCLOSED";
}

export function deriveFinancialDisplay(input: OpportunityFinancialInput): DerivedFinancialBadges {
  const compensationType = inferCompensationType(input);
  const feeType = inferFeeType(input);

  const rawComp = cleanText(input.stipend) || cleanText(input.salary);
  let compensationLabel = "Compensation not disclosed";
  let compensationAmount: string | null = null;

  if (compensationType === "PAID") {
    if (rawComp) {
      compensationLabel = rawComp;
      compensationAmount = rawComp;
    } else if (typeof input.minCompensation === "number" && input.minCompensation > 0) {
      const range =
        input.maxCompensation && input.maxCompensation > input.minCompensation
          ? `₹${input.minCompensation.toLocaleString("en-IN")} – ₹${input.maxCompensation.toLocaleString("en-IN")}`
          : `₹${input.minCompensation.toLocaleString("en-IN")}+`;
      compensationLabel = range;
      compensationAmount = range;
    } else {
      compensationLabel = "Paid opportunity";
    }
  } else if (compensationType === "UNPAID") {
    compensationLabel = "Unpaid";
  }

  const rawFee = cleanText(input.registrationFee);
  let feeLabel = "Fee not disclosed";
  let feeAmount: string | null = null;

  if (feeType === "FREE") {
    feeLabel = "Free registration";
    feeAmount = "Free";
  } else if (feeType === "PAID") {
    feeLabel = rawFee ? `Fee: ${rawFee}` : "Paid registration";
    feeAmount = rawFee || "Paid";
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
    compensationLabel,
    compensationAmount,
    feeType,
    feeLabel,
    feeAmount,
    prizeLabel,
  };
}
