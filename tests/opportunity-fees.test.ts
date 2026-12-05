import { describe, expect, it } from "vitest";
import { registrationFeeInput, registrationFeeDisplay, feeWhere, compensationWhere } from "../src/lib/opportunity-fees";
describe("opportunity fees and compensation", () => {
  it("does not treat the inherited external Free default as a verified fee", () => {
    expect(registrationFeeDisplay({ registrationFee: "Free", isExternal: true })).toBe("Fee not confirmed");
    expect(registrationFeeDisplay({})).toBe("Fee not listed");
  });
  it("keeps confirmed free entry and dollar or rupee fee amounts distinct", () => {
    expect(registrationFeeInput("Free")).toEqual({ registrationFee: "Free entry", isPaid: false });
    expect(registrationFeeInput("₹1,000 (Indian attendee)")).toEqual({ registrationFee: "₹1,000 (Indian attendee)", isPaid: true });
    expect(registrationFeeDisplay({ registrationFee: "Free", isPaid: true })).toBe("Paid entry");
    expect(registrationFeeDisplay({ registrationFee: "Free", price: "₹449 onwards" })).toBe("₹449 onwards");
  });
  it("filters paid entry independently from stipends or salary", () => {
    expect(feeWhere("paid")).toEqual({ isPaid: true });
    expect(feeWhere("free").AND).toBeDefined();
    expect(compensationWhere("paid").OR).toHaveLength(2);
    expect(JSON.stringify(compensationWhere("paid"))).not.toContain("hasPrizePool");
    expect(JSON.stringify(compensationWhere("unpaid"))).toContain("no stipend");
  });
});
