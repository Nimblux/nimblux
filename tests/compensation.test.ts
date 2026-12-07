import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";
import OpportunityCard from "../src/components/cards/OpportunityCard";
import OpportunityDetailClient from "../src/app/opportunity/[slug]/OpportunityDetailClient";
import { buildOpportunityListWhere } from "../src/lib/public-discovery";
import {
  deriveFinancialDisplay,
  inferCompensationType,
  inferFeeType,
} from "../src/lib/compensation";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/opportunity/test",
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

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

  it("renders accurate pay, currency, period, allowance, and fee labels on both Card and Detail page across all 5 cases", () => {
    const baseOpp = {
      deadline: "2026-12-25T18:29:59.999Z",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-07T00:00:00.000Z",
      applicationUrl: "https://example.com/apply",
      isExternal: true,
      verified: true,
      mode: "ONSITE",
      location: "India",
    };

    // 1. Paid fixed amount + allowance (IIT Mandi JRF)
    const iitMandi = {
      ...baseOpp,
      id: "opp-iit-mandi",
      slug: "nimblux-junior-research-fellow-sustainable-ai-and-deep-learning-iit-mandi",
      title: "Junior Research Fellow — Sustainable AI and Deep Learning, IIT Mandi",
      organization: "Indian Institute of Technology Mandi",
      category: "jobs",
      opportunityType: "JOB",
      stipend: "₹37,000 / month + applicable HRA",
      minCompensation: 37000,
      compensationType: "PAID",
      registrationFee: null,
      feeType: "NOT_DISCLOSED",
      currency: "INR",
      description: "Temporary JRF role with ₹37,000 per month plus applicable HRA.",
    };
    const mandiCard = renderToStaticMarkup(React.createElement(OpportunityCard, { opportunity: iitMandi }));
    const mandiDetail = renderToStaticMarkup(
      React.createElement(OpportunityDetailClient, { opportunity: iitMandi, related: [], initialSaved: false })
    );
    expect(mandiCard).toContain("₹37,000 / month + applicable HRA");
    expect(mandiCard).toContain("Fee not disclosed");
    expect(mandiDetail).toContain("₹37,000 / month + applicable HRA");

    // 2. Paid range (Tata Memorial Contractor Walk-In)
    const tmh = {
      ...baseOpp,
      id: "opp-tmh",
      slug: "nimblux-it-technical-engineer-tata-memorial-hospital-site-contractor-walk-in",
      title: "IT Technical Engineer — Tata Memorial Hospital Site, Contractor Walk-In",
      organization: "A-1 Facility and Property Managers Pvt. Ltd.",
      category: "jobs",
      opportunityType: "JOB",
      salary: "₹30,000–₹40,000 / month",
      minCompensation: 30000,
      maxCompensation: 40000,
      compensationType: "PAID",
      registrationFee: null,
      feeType: "NOT_DISCLOSED",
      currency: "INR",
      description: "Pay is listed at ₹30,000–₹40,000 per month.",
    };
    const tmhCard = renderToStaticMarkup(React.createElement(OpportunityCard, { opportunity: tmh }));
    const tmhDetail = renderToStaticMarkup(
      React.createElement(OpportunityDetailClient, { opportunity: tmh, related: [], initialSaved: false })
    );
    expect(tmhCard).toContain("₹30,000–₹40,000 / month");
    expect(tmhDetail).toContain("₹30,000–₹40,000 / month");

    // 3. Unknown fee even with legacy Free default (AAIF Chennai Meetup)
    const aaif = {
      ...baseOpp,
      id: "opp-aaif",
      slug: "nimblux-aaif-chennai-meetup-ai-agents-made-simple",
      title: "AAIF Chennai Meetup — AI Agents Made Simple",
      organization: "AI Alliance Foundation Chennai meetup organizers",
      category: "events",
      opportunityType: "EVENT",
      registrationFee: "Free",
      feeType: "FREE",
      description: "Meetup in Chennai. The organizer does not state a fee.",
    };
    const aaifCard = renderToStaticMarkup(React.createElement(OpportunityCard, { opportunity: aaif }));
    const aaifDetail = renderToStaticMarkup(
      React.createElement(OpportunityDetailClient, { opportunity: aaif, related: [], initialSaved: false })
    );
    expect(aaifCard).toContain("Fee not disclosed");
    expect(aaifCard).not.toContain("Free registration");
    expect(aaifDetail).toContain("Fee not disclosed");
    expect(aaifDetail).not.toContain("Free registration");

    // 4. Explicitly free event
    const freeEvent = {
      ...baseOpp,
      id: "opp-free-event",
      slug: "explicit-free-event",
      title: "Open Builders Meetup",
      organization: "NIMBLUX",
      category: "events",
      opportunityType: "EVENT",
      isExternal: false,
      registrationFee: "Free entry",
      feeType: "FREE",
      description: "Free entry for all students.",
    };
    const freeCard = renderToStaticMarkup(React.createElement(OpportunityCard, { opportunity: freeEvent }));
    expect(freeCard).toContain("Free registration");

    // 5. Legacy record with missing fields
    const legacy = {
      ...baseOpp,
      id: "opp-legacy",
      slug: "legacy-internship",
      title: "Legacy Internship",
      organization: "Legacy Org",
      category: "internships",
      opportunityType: "INTERNSHIP",
      stipend: null,
      salary: null,
      registrationFee: null,
      compensationType: undefined,
      feeType: undefined,
      description: "Legacy internship listing.",
    };
    const legacyCard = renderToStaticMarkup(React.createElement(OpportunityCard, { opportunity: legacy }));
    const legacyDetail = renderToStaticMarkup(
      React.createElement(OpportunityDetailClient, { opportunity: legacy, related: [], initialSaved: false })
    );
    expect(legacyCard).toContain("Fee not disclosed");
    expect(legacyCard).toContain("Comp. not disclosed");
    expect(legacyDetail).toContain("Fee not disclosed");
    expect(legacyDetail).toContain("Comp. not disclosed");
  });

  it("includes legacy stipend/salary records in Paid filter and excludes undisclosed fees from Free filter", () => {
    const paidWhere = buildOpportunityListWhere({ comp: "PAID", mode: "Remote", deadline: "Open" });
    expect(paidWhere.mode).toBe("REMOTE");
    expect(paidWhere.deadline).toBeDefined();
    const serializedPaid = JSON.stringify(paidWhere.AND);
    expect(serializedPaid).toContain('"stipend":{"not":null');
    expect(serializedPaid).toContain('"salary":{"not":null');

    const freeWhere = buildOpportunityListWhere({ fee: "free" });
    const serializedFree = JSON.stringify(freeWhere.AND);
    expect(serializedFree).toContain("does not state a fee");
    expect(serializedFree).toContain('"feeType":"FREE"');
  });
});
