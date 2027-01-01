import {
  accountRowChip,
  beganText,
  checksText,
  closingText,
  crewText,
  cuesText,
  incidentsText,
  leftText,
} from "./day-rows";
import { CLOSING_ROW, FUNCTION_ROW, LEFT } from "./reports.test-utils";

describe("what a row of the reports on running and closing weddings says (D-430)", () => {
  it("says how far a function's checks and its run of show are", () => {
    expect(checksText(FUNCTION_ROW)).toBe("10 of 12, 1 stuck");
    expect(checksText({ ...FUNCTION_ROW, checks: { total: 12, met: 12, stuck: 0 } })).toBe(
      "12 of 12",
    );
    expect(checksText({ ...FUNCTION_ROW, checks: { total: 0, met: 0, stuck: 0 } })).toBe(
      "None yet",
    );
    expect(cuesText(FUNCTION_ROW)).toBe("14");
    const live = { ...FUNCTION_ROW, readiness: "live" } as const;
    expect(cuesText({ ...live, cues: { total: 14, done: 8, skipped: 1 } })).toBe("9 of 14 over");
    expect(cuesText({ ...live, cues: { total: 0, done: 0, skipped: 0 } })).toBe("None yet");
  });

  it("says which sheet the crew holds, and whether it is the last word", () => {
    expect(crewText(FUNCTION_ROW)).toBe("Version 3, changed since");
    const sent = { version: 1, at: "2027-02-10T06:30:00.000Z", isBehind: false };
    expect(crewText({ ...FUNCTION_ROW, sent })).toBe("Version 1");
    expect(crewText({ ...FUNCTION_ROW, sent: null })).toBe("Not sent yet");
  });

  it.each([
    [null, "—"],
    [0, "On time"],
    [25, "25 minutes late"],
    [150, "3 hours late"],
  ])("says when a function began: %s", (minutesLate, text) => {
    expect(beganText({ ...FUNCTION_ROW, minutesLate })).toBe(text);
  });

  it("says what went wrong at a wedding, and what is left of it", () => {
    expect(incidentsText(CLOSING_ROW)).toBe("1 to fix, 1 serious");
    const quiet = { open: 0, serious: 0, fixed: 3 };
    expect(incidentsText({ ...CLOSING_ROW, incidents: quiet })).toBe("3 fixed");
    expect(incidentsText({ ...CLOSING_ROW, incidents: { ...quiet, fixed: 0 } })).toBe("None");
  });

  it("says how far a wedding is from being closed", () => {
    const text = (closing: typeof CLOSING_ROW.closing) => closingText({ ...CLOSING_ROW, closing });
    expect(text({ left: 4, closedOn: null })).toBe("4 left");
    expect(text({ left: 0, closedOn: null })).toBe("Ready to close");
    expect(text({ left: 0, closedOn: "2027-03-02" })).toBe("Closed 2 March 2027");
    expect(text(null)).toBe("Not yet");
    expect(accountRowChip(CLOSING_ROW).label).toBe("Waits for a yes");
  });

  it("says what a wedding left once its account is prepared", () => {
    expect(leftText(LEFT)).toBe("₹6,44,000, 16.1%");
    expect(leftText({ ...LEFT, marginPercent: null })).toBe("₹6,44,000");
    expect(leftText(null)).toBe("—");
  });
});
