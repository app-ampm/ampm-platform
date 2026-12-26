import { ALL_ASKED, filtersFor } from "./report-ask";
import { reportNamed } from "./report-names";
import { WEDDING_ID } from "../weddings/weddings.test-utils";

/** Past midnight in India on the 1st, and still the 31st by UTC. */
const NOW = new Date("2026-12-31T20:00:00.000Z");

describe("what a report is asked for (D-342)", () => {
  it("gives each report only the filters it knows, since the server refuses the rest", () => {
    const ask = { ...ALL_ASKED, projectId: WEDDING_ID, state: "late", days: "last_30" } as const;
    expect(filtersFor("weddings", ask, NOW)).toEqual({ weddings: "current" });
    expect(filtersFor("vendors", ask, NOW)).toEqual({ weddings: "current", projectId: WEDDING_ID });
    expect(filtersFor("guests", ask, NOW)).toEqual({ weddings: "current", projectId: WEDDING_ID });
    expect(filtersFor("functions", ask, NOW)).toEqual({
      weddings: "current",
      projectId: WEDDING_ID,
    });
    expect(filtersFor("closing", ask, NOW)).toEqual({ weddings: "current" });
    expect(filtersFor("answers", ask, NOW)).toEqual({
      weddings: "current",
      state: "late",
      projectId: WEDDING_ID,
    });
    expect(filtersFor("hotel-requests", ask, NOW)).toEqual({ from: "2026-12-02" });
  });

  it("counts the days by India's calendar", () => {
    const from = (days: "all" | "last_90" | "this_year") =>
      filtersFor("hotel-requests", { ...ALL_ASKED, days }, NOW);
    expect(from("this_year")).toEqual({ from: "2027-01-01" });
    expect(from("last_90")).toEqual({ from: "2026-10-03" });
    expect(from("all")).toEqual({});
  });

  it("knows a report by its address, and nothing else", () => {
    expect(reportNamed("hotel-requests")).toBe("hotel-requests");
    expect(reportNamed("toString")).toBeNull();
    expect(reportNamed(undefined)).toBeNull();
  });
});
