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
});
