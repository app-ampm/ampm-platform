import {
  answerChip,
  answeredWords,
  answerLine,
  askedInFull,
  askedLine,
  changesAsked,
  decidersLine,
  kindAndPrice,
  longestWait,
  openKeysLine,
  outcomeMark,
  remindState,
  sentBy,
  waitingCell,
  waitingFor,
  withFamilyTitle,
} from "./tracker.format";
import {
  AGREED,
  answered,
  KABIR,
  PALACE,
  RETREAT,
  TO_CHANGE,
  VENDOR_PRICE,
} from "./wedding-approvals.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");

describe("the table of what waits", () => {
  it("says what it is and for how much, who sent it and when, and whose answer is missing", () => {
    expect(kindAndPrice(PALACE)).toBe("Hotel proposal");
    expect(kindAndPrice(VENDOR_PRICE)).toBe("Vendor proposal, ₹2,50,000");
    expect(sentBy(PALACE, NOW)).toBe("Ishaan, 2 November");
    expect(sentBy({ ...PALACE, requestedAt: NOW.toISOString() }, NOW)).toBe("Ishaan, today");
    expect(waitingFor(PALACE, NOW)).toBe("By 20 November");
    expect(waitingFor(RETREAT, NOW)).toBe("For Kabir, by 25 November");
  });
});

describe("a row of what they answered", () => {
  it("names who said yes and when, and has their own words where they want something else", () => {
    expect(answeredWords(AGREED, NOW)).toEqual({ line: "Kabir, 5 November. Hotel proposal" });
    expect(outcomeMark(AGREED)).toEqual({ label: "Approved", tone: "success" });
    expect(answeredWords(TO_CHANGE, NOW)).toEqual({
      line: "“Sixty rooms, please”",
      meta: "Ananya. Hotel proposal",
      day: "5 November",
    });
    expect(outcomeMark(TO_CHANGE).label).toBe("Changes asked");
    expect(outcomeMark({ status: "rejected" }).label).toBe("Said no");
  });
});

describe("decidersLine", () => {
  const both = { ...PALACE, title: "The contract", requiredDecisions: 2 };

  it("says whose yes it takes, by the rule of what they were asked", () => {
    const either = "Ananya or Kabir. One yes is enough, and we tell the other one.";
    expect(decidersLine([PALACE])).toBe(either);
    expect(decidersLine([both])).toBe("Ananya and Kabir both need to say yes.");
    expect(decidersLine([PALACE, both])).toBe(`${either} The contract needs a yes from both.`);
    const alone = { ...PALACE, approvers: PALACE.approvers.slice(0, 1) };
    expect(decidersLine([alone])).toBe("Ananya decides for the family.");
    expect(decidersLine([])).toBeNull();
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
    expect(askedInFull(reminded, NOW)).toBe(
      "Asked 2 November, to answer by 20 November. Reminded 5 November.",
    );
    expect(answerLine(answered(), NOW)).toBe("Said yes, 5 November");
    const [recorded] = AGREED.answers;
    expect(recorded && answerLine(recorded, NOW)).toBe(
      "Said yes, 5 November. Written down by Priya Manager",
    );
  });

  it("keeps the changes no newer version has answered, and names what holds a wedding back", () => {
    expect(changesAsked([AGREED, TO_CHANGE])).toEqual([TO_CHANGE]);
    expect(openKeysLine([{ recordType: "hotel_proposal", state: "waiting" }])).toBe(
      "They haven’t said yes to the hotel yet.",
    );
  });
});
