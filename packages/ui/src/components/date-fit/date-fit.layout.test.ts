import { fitDays, nightsBetween } from "./date-fit.layout";

const NIGHTS = { from: "2027-11-19", to: "2027-11-21", earliest: "2027-01-01" } as const;
const kinds = (days: ReturnType<typeof fitDays>) => days.map(({ kind }) => kind[0]).join("");

describe("fitDays", () => {
  it("stands the nights in the middle, three days either side dashed", () => {
    const days = fitDays({ ...NIGHTS, isFlexible: true }, 15);
    expect(days[0]?.day).toBe("2027-11-13");
    expect(kinds(days)).toBe("oooaaannnaaaooo");
    expect(kinds(fitDays({ ...NIGHTS, isFlexible: true }, 9))).toBe("aaannnaaa");
  });

  it("dashes nothing when the dates can’t move, and no day that has gone", () => {
    expect(kinds(fitDays({ ...NIGHTS, isFlexible: false }, 9))).toBe("ooonnnooo");
    const today = { ...NIGHTS, isFlexible: true, earliest: "2027-11-18" };
    expect(kinds(fitDays(today, 9))).toBe("ooannnaaa");
  });

  it("goes over the end of a month", () => {
    const days = fitDays({ ...NIGHTS, from: "2027-11-30", to: "2027-12-01", isFlexible: false }, 9);
    expect(days.map(({ day }) => day.slice(8)).join(" ")).toBe("27 28 29 30 01 02 03 04 05");
  });

  it("draws nothing without dates, with dates that run backwards, or for a stay as long as the strip", () => {
    expect(fitDays({ ...NIGHTS, from: "", isFlexible: true }, 9)).toEqual([]);
    expect(fitDays({ ...NIGHTS, to: "2027-11-18", isFlexible: true }, 9)).toEqual([]);
    expect(fitDays({ ...NIGHTS, to: "2027-11-26", isFlexible: true }, 9)).toEqual([]);
  });

  it("counts the nights from the first to the last", () => {
    expect(nightsBetween(NIGHTS)).toBe(3);
    expect(nightsBetween({ from: "2027-11-19", to: "2027-11-19" })).toBe(1);
    expect(nightsBetween({ from: "soon", to: "2027-11-19" })).toBe(0);
  });
});
