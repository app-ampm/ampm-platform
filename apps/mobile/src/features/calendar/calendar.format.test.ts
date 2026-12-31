import {
  chipDetail,
  chipTitle,
  daySpoken,
  dayTitle,
  entryDetail,
  entryHref,
  entrySpoken,
  entryWords,
  isLate,
  isShown,
  periodSummary,
} from "./calendar.format";
import { periodOf } from "./calendar-period";
import {
  CHAIRS,
  DECOR,
  DEPOSIT,
  NOVEMBER,
  SANGEET,
  SHIFT,
  VISIT,
  WEDDING_DAY,
} from "./calendar.test-utils";

const TODAY = "2026-11-06";

describe("the words of the calendar", () => {
  it("says in a few words what is on, the kind of it first where the title does not say it", () => {
    expect(NOVEMBER.map(entryWords)).toEqual([
      "Count the chairs",
      "Visit, Raj Niwas Palace, 11:00",
      "Payment due, Deposit",
      "Answer due, Décor",
      "Sangeet, Kapoor and Shah",
      "Kapoor and Shah",
    ]);
  });

  it("has in a week what it is over when and whose it is", () => {
    const chips = [...NOVEMBER, SHIFT].map((it) => [chipTitle(it), chipDetail(it, TODAY)]);
    expect(chips).toEqual([
      ["Count the chairs", "Late. Your task, Ananya & Kabir"],
      ["Hotel visit, The Sharma wedding", "11:00, Raj Niwas Palace. Not confirmed yet"],
      ["Deposit", "Payment due, Kapoor and Shah"],
      ["Décor", "Answer due, Ananya & Kabir"],
      ["Sangeet", "19:30, Kapoor and Shah"],
      ["Kapoor and Shah", "A day of the wedding"],
      ["Your shift, Sangeet", "16:00, Kapoor and Shah"],
    ]);
  });

  it("says whose it is, and what is not settled about it", () => {
    expect(entryDetail(SANGEET)).toBe("Kapoor and Shah, until 01:00");
    expect(entryDetail({ ...SANGEET, until: null, isConfirmed: false })).toBe(
      "Kapoor and Shah. Not confirmed yet",
    );
    expect(entryDetail(VISIT)).toBe("Hotel visit with The Sharma wedding. Not confirmed yet");
    expect(entryDetail(CHAIRS)).toBe("Your task, Ananya & Kabir");
    expect(entryDetail({ ...CHAIRS, isMine: false, wedding: null })).toBe("Priya Manager’s task");
  });

  it("has somebody's own shift among the weddings, and opens the roster it is on (D-410)", () => {
    expect(entryWords(SHIFT)).toBe("Your shift, Sangeet, 16:00");
    expect(entrySpoken(SHIFT, TODAY)).toBe(
      "16:00, Sangeet. Your shift until 01:00, Kapoor and Shah",
    );
    expect(isShown(SHIFT, "weddings")).toBe(true);
    expect(entryHref(SHIFT)).toEqual({
      pathname: "/weddings/[projectId]/roster",
      params: { projectId: SHIFT.wedding.id },
    });
    // A shift and the function it is at are one wedding.
    const november = periodOf("month", TODAY);
    expect(periodSummary([SANGEET, SHIFT], november, TODAY)).toBe("One wedding this month");
  });

  it("calls late only what was due by a day that has passed", () => {
    expect(isLate(CHAIRS, TODAY)).toBe(true);
    expect(isLate(DEPOSIT, TODAY)).toBe(false);
    expect(isLate({ ...SANGEET, day: "2026-11-01" }, TODAY)).toBe(false);
  });

  it("says a row and a day in one breath", () => {
    expect(entrySpoken(SANGEET, TODAY)).toBe("19:30, Sangeet. Kapoor and Shah, until 01:00");
    expect(entrySpoken(CHAIRS, TODAY)).toBe(
      "Due, Count the chairs. Your task, Ananya & Kabir. Late",
    );
    expect(daySpoken(TODAY, [DEPOSIT], TODAY)).toContain("today. Payment due, Deposit");
    expect(daySpoken("2026-11-07", [], TODAY)).toMatch(/Nothing on$/);
    expect(dayTitle(TODAY, TODAY)).toBe("Today, Friday 6 November");
  });

  it("opens each thing where it is looked after", () => {
    expect(entryHref(SANGEET)).toMatchObject({
      params: { projectId: SANGEET.wedding.id, functionId: SANGEET.id },
    });
    expect(entryHref(VISIT)).toEqual({
      pathname: "/enquiries/[id]",
      params: { id: VISIT.enquiryId },
    });
    expect(entryHref(WEDDING_DAY)).toMatchObject({ params: { projectId: WEDDING_DAY.id } });
    expect(entryHref(CHAIRS)).toMatchObject({ params: { taskId: CHAIRS.id } });
    expect(entryHref(DEPOSIT)).toMatchObject({ params: { milestoneId: DEPOSIT.id } });
    expect(entryHref(DECOR)).toMatchObject({ pathname: "/weddings/[projectId]/approvals" });
  });

  it("narrows to a kind, or to what is the reader's own", () => {
    const shown = (show: Parameters<typeof isShown>[1]) =>
      NOVEMBER.filter((entry) => isShown(entry, show)).map(({ kind }) => kind);
    expect(shown("everything")).toHaveLength(NOVEMBER.length);
    expect(shown("weddings")).toEqual(["function", "wedding"]);
    expect(shown("visits")).toEqual(["visit"]);
    expect(shown("due")).toEqual(["task", "payment", "answer"]);
    expect(shown("mine")).toEqual(["task", "function", "wedding"]);
  });

  it("sums the month up as the board does, each wedding once", () => {
    const november = periodOf("month", TODAY);
    expect(periodSummary(NOVEMBER, november, TODAY)).toBe(
      "One wedding this month, one visit and three things due",
    );
    expect(periodSummary([SANGEET, VISIT], november, TODAY)).toBe(
      "One wedding this month, and one visit",
    );
    expect(periodSummary([SANGEET], november, "2026-12-01")).toBe("One wedding");
    expect(periodSummary([], periodOf("week", TODAY), TODAY)).toBe("Nothing on this week");
  });
});
