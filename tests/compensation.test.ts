import { describe, it, expect } from "vitest";
import {
  deriveFinancialDisplay,
  inferCompensationType,
  inferFeeType,
} from "../src/lib/compensation";

describe("Compensation & Registration Fee Separation", () => {
  it("never classifies missing stipend or salary as Unpaid", () => {
    const res = deriveFinancialDisplay({
      category: "internships",
      stipend: null,
      salary: null,
      registrationFee: "Free",
      isPaid: false,
    });
    expect(res.compensationType).toBe("NOT_DISCLOSED");
    expect(res.compensationLabel).toBe("Compensation not disclosed");
    expect(res.feeType).toBe("FREE");
    expect(res.feeLabel).toBe("Free registration");
  });

  it("handles Paid Internship + Free Registration accurately without conflation", () => {
    const res = deriveFinancialDisplay({
      category: "internships",
      stipend: "₹20,000 / month",
      registrationFee: "Free",
      isPaid: false,
    });
    expect(res.compensationType).toBe("PAID");
    expect(res.compensationLabel).toBe("₹20,000 / month");
    expect(res.feeType).toBe("FREE");
    expect(res.feeLabel).toBe("Free registration");
  });

  it("handles Paid Conference Fee + Compensation Not Disclosed separately", () => {
    const res = deriveFinancialDisplay({
      category: "conferences",
      stipend: null,
      salary: null,
      registrationFee: "₹1,000 (Indian attendee)",
      isPaid: true,
    });
    expect(res.compensationType).toBe("NOT_DISCLOSED");
    expect(res.feeType).toBe("PAID");
    expect(res.feeLabel).toContain("₹1,000");
  });

  it("detects explicit unpaid internships accurately", () => {
    expect(
      inferCompensationType({ category: "internships", stipend: "Unpaid (Certificate provided)" })
    ).toBe("UNPAID");
    expect(
      inferFeeType({ registrationFee: null, isPaid: false })
    ).toBe("NOT_DISCLOSED");
  });

  it("never classifies 'Not-Disclosed' or 'Not Discloser' as PAID even if DB stored PAID", () => {
    const recro = deriveFinancialDisplay({
      category: "jobs",
      salary: "Not-Disclosed",
      compensationType: "PAID",
      registrationFee: "Free",
      isPaid: true,
    });
    expect(recro.compensationType).toBe("NOT_DISCLOSED");
    expect(recro.compensationLabel).toBe("Compensation not disclosed");

    const ibm = deriveFinancialDisplay({
      category: "jobs",
      salary: "Not Discloser",
      compensationType: "PAID",
      registrationFee: "Free",
      isPaid: true,
    });
    expect(ibm.compensationType).toBe("NOT_DISCLOSED");
  });

  it("supports consolidated, performance-based, fixed+HRA, and amount-not-stated pay kinds", () => {
    const iitIndore = deriveFinancialDisplay({
      category: "jobs",
      stipend: "₹37,000 / month + 20% HRA",
      registrationFee: "Free",
    });
    expect(iitIndore.compensationType).toBe("PAID");
    expect(iitIndore.payKind).toBe("FIXED");
    expect(iitIndore.compensationCurrency).toBe("INR");
    expect(iitIndore.compensationCadence).toBe("month");

    const consolidated = deriveFinancialDisplay({
      category: "internships",
      stipend: "₹20,000 consolidated (see notice)",
    });
    expect(consolidated.payKind).toBe("CONSOLIDATED");
    expect(consolidated.compensationCadence).toBe("consolidated");

    const perf = deriveFinancialDisplay({
      category: "internships",
      stipend: "Performance-based incentive",
    });
    expect(perf.payKind).toBe("PERFORMANCE_BASED");

    const cmi = deriveFinancialDisplay({
      category: "internships",
      stipend: "Fellowship provided; amount not stated",
    });
    expect(cmi.payKind).toBe("PAID_AMOUNT_NOT_DISCLOSED");
  });

  it("formats bare numeric course price with currency and flags incomplete paid courses", () => {
    const course = deriveFinancialDisplay({
      category: "courses",
      price: "199",
      currency: "INR",
      registrationFee: "Free",
      feeType: "FREE",
      isPaid: true,
      curriculum: null,
      description: "Short course note",
      organization: "CareerLense",
    });
    expect(course.feeType).toBe("PAID");
    expect(course.feeAmount).toBe("₹199");
    expect(course.feeLabel).toBe("Fee: ₹199");
    expect(course.isCourseCompleteForFeature).toBe(false);
  });

  it("handles IIT Mandi fixed stipend + HRA, Tata Memorial salary range, and AAIF Chennai undisclosed fee", () => {
    const iitMandi = deriveFinancialDisplay({
      category: "jobs",
      opportunityType: "Fellowship",
      stipend: "₹37,000 / month + applicable HRA",
      compensationType: "PAID",
      minCompensation: 37000,
      maxCompensation: null,
      currency: "INR",
    });
    expect(iitMandi.compensationType).toBe("PAID");
    expect(iitMandi.payKind).toBe("FIXED");
    expect(iitMandi.compensationLabel).toBe("₹37,000 / month + applicable HRA");
    expect(iitMandi.compensationConditions).toBe("plus applicable HRA");

    const tmh = deriveFinancialDisplay({
      category: "jobs",
      opportunityType: "Job",
      salary: "₹30,000–₹40,000 / month",
      compensationType: "PAID",
      minCompensation: 30000,
      maxCompensation: 40000,
      currency: "INR",
    });
    expect(tmh.compensationType).toBe("PAID");
    expect(tmh.payKind).toBe("RANGE");
    expect(tmh.compensationLabel).toBe("₹30,000–₹40,000 / month");

    // AAIF Chennai Meetup had legacy schema default registrationFee="Free" & feeType="FREE"
    // without an explicit free-entry confirmation in its copy
    const aaifLegacy = deriveFinancialDisplay({
      category: "events",
      opportunityType: "Event",
      isExternal: true,
      registrationFee: "Free",
      feeType: "FREE",
      description:
        "Join AI Agents Made Simple meetup in Chennai. Register via Luma; host approval required.",
    });
    expect(aaifLegacy.feeType).toBe("NOT_DISCLOSED");
    expect(aaifLegacy.feeLabel).toBe("Fee not disclosed");

    const aaifNull = deriveFinancialDisplay({
      category: "events",
      opportunityType: "Event",
      isExternal: true,
      registrationFee: null,
      feeType: "NOT_DISCLOSED",
      description:
        "Register on Luma. Luma registration page does not publish an entry fee.",
    });
    expect(aaifNull.feeType).toBe("NOT_DISCLOSED");
    expect(aaifNull.feeLabel).toBe("Fee not disclosed");
  });

  it("keeps explicitly confirmed free events formatted as free registration", () => {
    const freeMeetup = deriveFinancialDisplay({
      category: "events",
      opportunityType: "Event",
      isExternal: true,
      registrationFee: "Free",
      feeType: "FREE",
      description: "Free entry meetup for students in Bengaluru. Open for all.",
    });
    expect(freeMeetup.feeType).toBe("FREE");
    expect(freeMeetup.feeLabel).toBe("Free registration");
  });
});
