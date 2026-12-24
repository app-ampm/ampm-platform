import {
  answerChip,
  answerLine,
  askedLine,
  changesAsked,
  longestWait,
  openKeysLine,
  remindState,
  trackerTitle,
  waitingCell,
  withFamilyTitle,
} from "./tracker.format";
import {
  AGREED,
  answered,
  KABIR,
  PALACE,
  RETREAT,
  TO_CHANGE,
} from "./wedding-approvals.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");
const COUNTS = { waiting: 0, approved: 0, changesAsked: 0, declined: 0 };

describe("trackerTitle", () => {
  it("counts what waits, and says when nothing does or nothing was ever asked", () => {
    expect(trackerTitle({ ...COUNTS, waiting: 4, approved: 9 })).toBe("Four with the client");
    expect(trackerTitle({ ...COUNTS, declined: 1 })).toBe("Everything is answered");
    expect(trackerTitle(COUNTS)).toBe("Nothing asked yet");
  });
});

describe("how long it has waited", () => {
  it("counts days in India, whatever the hour", () => {
    expect(waitingCell(PALACE, NOW)).toBe("4 days");
    expect(waitingCell(RETREAT, NOW)).toBe("1 day");
    // 00:30 on the 6th in India, still the 5th in UTC.
    const early = { ...PALACE, requestedAt: "2026-11-05T19:00:00.000Z" };
    expect(waitingCell(early, NOW)).toBe("Today");
    expect(waitingCell(AGREED, NOW)).toBe("Decided");
  });

  it("names the one that has waited longest", () => {
    expect(longestWait([RETREAT, PALACE], NOW)).toBe(
      "Raj Niwas Palace has waited longest, 4 days.",
    );
    expect(longestWait([RETREAT], NOW)).toBe("Bagh Mahal Retreat has waited 1 day.");
    const today = { ...PALACE, requestedAt: NOW.toISOString() };
    expect(longestWait([today], NOW)).toBe("They were asked about Raj Niwas Palace today.");
    expect(longestWait([today, today], NOW)).toBe("All asked today.");
    expect(longestWait([], NOW)).toBeNull();
    expect(withFamilyTitle(1)).toBe("One decision is with the family");
    expect(withFamilyTitle(4)).toBe("Four decisions are with the family");
  });
});

describe("answerChip", () => {
  const fresh = { ...PALACE, requestedAt: "2026-11-05T06:30:00.000Z" };

  it("says whether to wait, for whom, or to chase", () => {
    expect(answerChip(fresh, NOW).label).toBe("Waiting");
    expect(answerChip(RETREAT, NOW).label).toBe("Waiting for Kabir");
    expect(answerChip(PALACE, NOW)).toMatchObject({ label: "Chase", tone: "danger" });
    expect(answerChip({ ...fresh, answerBy: "2026-11-06" }, NOW).label).toBe("Chase");
  });

  it("names who answered", () => {
    expect(answerChip(AGREED, NOW).label).toBe("Yes, from Kabir");
    const both = { ...AGREED, answers: [answered(), answered({ approver: KABIR })] };
    expect(answerChip(both, NOW).label).toBe("Yes, from both");
    const no = { ...AGREED, status: "rejected", answers: [answered({ decision: "rejected" })] };
    expect(answerChip({ ...AGREED, ...no, status: "rejected" }, NOW).label).toBe("No, from Ananya");
    expect(answerChip(TO_CHANGE, NOW).label).toBe("Changes asked");
    expect(answerChip({ ...AGREED, status: "superseded" }, NOW).label).toBe("Replaced");
  });
});

describe("remindState", () => {
  it("counts those a reminder is about, and says why it can't go today", () => {
    const asked = { ...PALACE, requestedAt: NOW.toISOString() };
    expect(remindState([], NOW)).toBeNull();
    expect(remindState([PALACE, RETREAT, asked], NOW)).toEqual({
      label: "Remind them about 2",
      canSend: true,
    });
    expect(remindState([asked], NOW)).toEqual({ label: "Remind from tomorrow", canSend: false });
    const reminded = { ...PALACE, remindedAt: "2026-11-06T03:00:00.000Z" };
    expect(remindState([reminded, asked], NOW)).toEqual({
      label: "Reminded today",
      canSend: false,
    });
  });
});

describe("the lines of one approval", () => {
  it("says when they were asked and reminded, and who wrote an answer down", () => {
    expect(askedLine(PALACE, NOW)).toBe("Asked 2 Nov, to answer by 20 Nov.");
    const reminded = { ...PALACE, remindedAt: "2026-11-05T06:30:00.000Z" };
    expect(askedLine(reminded, NOW)).toBe("Asked 2 Nov, to answer by 20 Nov. Reminded 5 Nov.");
    expect(answerLine(answered(), NOW)).toBe("Said yes, 5 Nov");
    const [recorded] = AGREED.answers;
    expect(recorded && answerLine(recorded, NOW)).toBe(
      "Said yes, 5 Nov. Written down by Priya Manager",
    );
  });

  it("keeps the changes no newer version has answered, and names what holds a wedding back", () => {
    expect(changesAsked([AGREED, TO_CHANGE])).toEqual([TO_CHANGE]);
    expect(openKeysLine([{ recordType: "hotel_proposal", state: "waiting" }])).toBe(
      "They haven’t said yes to the hotel yet.",
    );
  });
});
