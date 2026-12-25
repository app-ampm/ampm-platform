import {
  answerRowChip,
  bringsText,
  comingText,
  nextText,
  offerText,
  openText,
  platesText,
  replyText,
  requestRowChip,
  toAnswerText,
  tookText,
  vendorRowChip,
} from "./report-rows";
import { ANSWER_ROW, GUEST_ROW, PROGRESS_ROW, REQUEST_ROW, VENDOR_ROW } from "./reports.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");

describe("what a row of a report says (D-342)", () => {
  it("says what is open, how much of it is late, and what is next", () => {
    expect(openText(4, 1, "None open")).toBe("4 open, 1 late");
    expect(openText(4, 0, "None open")).toBe("4 open");
    expect(openText(0, 0, "None open")).toBe("None open");
    expect(nextText(PROGRESS_ROW, NOW)).toBe("9 Nov: Book the band");
    expect(nextText({ ...PROGRESS_ROW, next: null }, NOW)).toBe("Nothing with a day");
  });

  it.each([
    [{ status: "approved" as const, isLate: false }, "Approved"],
    [{ status: "revision_requested" as const, isLate: false }, "Asked for changes"],
    [{ status: "rejected" as const, isLate: false }, "Said no"],
    [{ status: "submitted" as const, isLate: false }, "Waiting"],
    [{ status: "submitted" as const, isLate: true }, "Late"],
  ])("says where an answer stands: %o", (overrides, label) => {
    expect(answerRowChip({ ...ANSWER_ROW, ...overrides }).label).toBe(label);
  });

  it.each([
    [null, "—"],
    [0, "The same day"],
    [1, "1 day"],
    [4, "4 days"],
  ])("says how long a family took: %s", (daysTaken, text) => {
    expect(tookText({ ...ANSWER_ROW, daysTaken })).toBe(text);
  });

  it("says how many come to a function, who is waited for, and what they eat", () => {
    expect(comingText(GUEST_ROW)).toBe("22 of 40");
    // The one who isn't sure is still to be heard from.
    expect(toAnswerText(GUEST_ROW)).toBe("9");
    expect(toAnswerText({ ...GUEST_ROW, noReply: 0, maybe: 0 })).toBe("Nobody");
    // Jain food is veg; an eggetarian is neither, as on the headcount; nobody has asked one of them.
    expect(platesText(GUEST_ROW)).toBe("15 veg, 5 non-veg, 1 other, 1 not asked");
    expect(platesText({ ...GUEST_ROW, diets: [{ diet: "veg", guests: 22 }] })).toBe("22 veg");
    expect(platesText({ ...GUEST_ROW, coming: 0, diets: [] })).toBe("—");
  });

  it("says a vendor is chosen, and that nobody signed", () => {
    const chip = (overrides: Partial<typeof VENDOR_ROW>) =>
      vendorRowChip({ ...VENDOR_ROW, ...overrides }).label;
    expect(chip({})).toBe("Chosen, not signed");
    expect(chip({ contract: "signed" })).toBe("Chosen");
    expect(chip({ status: "option", contract: "none" })).toBe("Put forward");
    expect(chip({ status: "contracted", contract: "signed" })).toBe("Contract signed");
    expect(bringsText(VENDOR_ROW)).toBe("3 of 5, 1 late");
    expect(bringsText({ ...VENDOR_ROW, brings: { total: 0, accepted: 0, late: 0 } })).toBe(
      "Nothing yet",
    );
  });

  it("says how a request to a hotel ended", () => {
    const chip = (overrides: Partial<typeof REQUEST_ROW>) =>
      requestRowChip({ ...REQUEST_ROW, ...overrides }).label;
    expect(chip({})).toBe("Client decision");
    expect(chip({ status: "closed", outcome: "booked" })).toBe("Booked");
    expect(chip({ status: "closed", outcome: "no_availability" })).toBe("No availability");
    expect(chip({ status: "closed", outcome: null })).toBe("Closed");
  });

  it("says what a client was offered, and how long they waited for a word", () => {
    expect(offerText(REQUEST_ROW)).toBe("₹42,00,000, accepted");
    expect(offerText({ ...REQUEST_ROW, offer: null })).toBe("—");
    const waited = (hoursToReply: number | null) => replyText({ ...REQUEST_ROW, hoursToReply });
    expect([null, 0, 1, 30, 72].map(waited)).toEqual([
      "Not yet",
      "Under an hour",
      "1 hour",
      "30 hours",
      "3 days",
    ]);
  });
});
