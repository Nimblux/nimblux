import { afterEach, describe, expect, it, vi } from "vitest";
import { deriveTimelineDisplay, getDaysRemaining } from "@/lib/utils";

describe("Hackathon deadline labels", () => {
  afterEach(() => vi.useRealTimers());
  it("uses the local calendar date even when less than 24 hours remain", () => {
    vi.useFakeTimers().setSystemTime(new Date("2026-12-27T18:00:00Z"));
    const deadline = "2026-12-28T00:00:00Z";
    expect(deriveTimelineDisplay({deadline}).statusBadgeText).toBe("Closes tomorrow");
    expect(getDaysRemaining(deadline, "America/New_York").text).toBe("Closes today");
    vi.setSystemTime(new Date("2026-12-27T18:31:00Z"));
    expect(deriveTimelineDisplay({deadline}).statusBadgeText).toBe("Closes today");
    vi.setSystemTime(new Date("2026-12-28T00:01:00Z"));
    expect(deriveTimelineDisplay({deadline}).isClosed).toBe(true);
  });
  it("keeps rolling and unknown deadlines separate", () => {
    expect(deriveTimelineDisplay({description:"Rolling deadline"}).isRolling).toBe(true);
    expect(deriveTimelineDisplay({}).statusBadgeText).toBe("Cutoff unknown");
  });
});
