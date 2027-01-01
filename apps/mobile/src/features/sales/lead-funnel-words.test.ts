import type { LeadFunnelView } from "@ampm/core";

import { convertedFinding, leadsNote, rangeInWords, sourceFinding } from "./lead-funnel-words";
import { leadFunnelViewFixture } from "./sales.test-utils";

const stages = (total: number, byStatus: LeadFunnelView["byStatus"]) =>
  leadFunnelViewFixture({ total, byStatus });

describe("lead funnel words (Admin-Reports)", () => {
  it("says how many leads become clients", () => {
    expect(convertedFinding(leadFunnelViewFixture())).toBe("1 in 6 leads becomes a client");
    expect(convertedFinding(stages(4, [{ status: "new", count: 4 }]))).toBe(
      "No lead has become a client yet",
    );
    expect(convertedFinding(stages(3, [{ status: "converted", count: 3 }]))).toBe(
      "Every lead became a client",
    );
    const most = stages(10, [
      { status: "converted", count: 9 },
      { status: "new", count: 1 },
    ]);
    expect(convertedFinding(most)).toBe("Most leads become clients");
  });

  it("adds them up, leaving out what nobody is", () => {
    expect(leadsNote(leadFunnelViewFixture())).toBe(
      "12 leads in all: 9 still open, 2 now clients and 1 closed.",
    );
    expect(leadsNote(stages(1, [{ status: "new", count: 1 }]))).toBe(
      "1 lead in all: 1 still open.",
    );
  });

  it("names the source that brings the most, and every one that ties", () => {
    const source = (name: string, count: number) => ({
      sourceKey: name.toLowerCase(),
      name,
      count,
    });
    const from = (...bySource: LeadFunnelView["bySource"]) =>
      sourceFinding(leadFunnelViewFixture({ bySource }));
    expect(from(source("Instagram", 7), source("Referral", 5))).toBe(
      "Instagram brings the most leads",
    );
    expect(from(source("Instagram", 5), source("Referral", 5), source("Website", 1))).toBe(
      "Instagram and Referral bring the most leads",
    );
    expect(from(source("Instagram", 2), source("Referral", 2))).toBe(
      "Every source brings as many leads",
    );
  });

  it("says which days the numbers cover", () => {
    expect(rangeInWords({})).toBe("Every lead we have had");
    expect(rangeInWords({ from: "2026-10-09T00:00:00.000Z", to: "2026-11-08T10:00:00.000Z" })).toBe(
      "9 October 2026 to 8 November 2026",
    );
  });
});
