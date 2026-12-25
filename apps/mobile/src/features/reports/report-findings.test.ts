import {
  answersFinding,
  answersNote,
  budgetFinding,
  budgetNote,
  guestsFinding,
  guestsNote,
  hotelRequestsFinding,
  hotelRequestsNote,
  marginFinding,
  marginNote,
  progressFinding,
  progressNote,
  vendorsFinding,
  vendorsNote,
} from "./report-findings";
import { ANSWERS, BUDGETS, GUESTS, MARGINS } from "./reports.test-utils";
import { rupees } from "../wedding-budget/wedding-budget.test-utils";

describe("what a report's numbers say (D-342)", () => {
  it.each([
    [5, 2, "Two of five weddings have something late"],
    [5, 1, "One of five weddings has something late"],
    [2, 2, "Both weddings have something late"],
    [3, 3, "All three weddings have something late"],
    [1, 1, "The wedding has something late"],
    [4, 0, "Nothing is late on any wedding"],
  ])("say of %i weddings, %i of them late: %s", (weddings, withLate, finding) => {
    const summary = { weddings, withLate, lateTasks: 0, waitingAnswers: 0, lateAnswers: 0 };
    expect(progressFinding(summary)).toBe(finding);
    expect(progressNote(summary)).toMatch(/weddings? in all\.$/);
  });

  it("say how long families take, and how many answered in time", () => {
    expect(answersFinding(ANSWERS)).toBe("Families usually answer in three days");
    expect(answersFinding({ ...ANSWERS, usualDays: 1 })).toBe("Families usually answer in one day");
    expect(answersFinding({ ...ANSWERS, usualDays: 0 })).toBe(
      "Families usually answer the same day",
    );
    expect(answersNote(ANSWERS)).toBe("3 of 4 answers came in time. 1 is late now.");
  });

  it.each([
    [12, 3, "Three of 12 households have still to answer"],
    [12, 1, "One of 12 households has still to answer"],
    [1, 1, "The household has still to answer"],
    [12, 0, "Everybody has answered"],
  ])("say of %i households, %i of them silent: %s", (invited, waiting, finding) => {
    expect(guestsFinding({ ...GUESTS, households: { invited, waiting } })).toBe(finding);
  });

  it("say how many guests come to something", () => {
    expect(guestsNote(GUESTS)).toBe("22 of 40 guests are coming to something.");
    const one = { invited: 1, coming: 1, waiting: 0 };
    expect(guestsNote({ ...GUESTS, people: one })).toBe("1 of 1 guest is coming to something.");
  });

  it("say what is waited for before the first answer", () => {
    const first = {
      ...ANSWERS,
      waiting: 2,
      late: 0,
      approved: 0,
      changesAsked: 0,
      usualDays: null,
    };
    expect(answersFinding(first)).toBe("Two answers to wait for");
    expect(answersNote(first)).toBeNull();
  });

  it.each([
    [0, 0, "Nothing is approved yet"],
    [100_000, 0, "Nothing is paid yet"],
    [100_000, 15_000, "Families have paid 15% of what they approved"],
    [100_000, 100, "Families have paid 1% of what they approved"],
    [100_000, 99_900, "Families have paid 99% of what they approved"],
    [100_000, 100_000, "Families have paid for all they approved"],
  ])("say of ₹%i approved and ₹%i paid: %s", (approved, received, finding) => {
    expect(
      budgetFinding({ ...BUDGETS, approved: rupees(approved), received: rupees(received) }),
    ).toBe(finding);
  });

  it("say how far what they approved is from the plan, and what is late", () => {
    expect(budgetNote(BUDGETS)).toBe("They approved ₹1 lakh under our plan. ₹2 lakh is late.");
    expect(budgetNote({ ...BUDGETS, overPlan: rupees(250_000), late: rupees(0) })).toBe(
      "They approved ₹2.5 lakh over our plan.",
    );
    expect(budgetNote({ ...BUDGETS, overPlan: rupees(0), late: rupees(0) })).toBeNull();
  });

  it("measure the margins by AMPM's target, and never put a share in a title without one", () => {
    expect(marginFinding(MARGINS)).toBe("One wedding is under our 18% margin");
    expect(marginFinding({ ...MARGINS, target: { percent: 18, under: 2 } })).toBe(
      "Two weddings are under our 18% margin",
    );
    expect(marginFinding({ ...MARGINS, target: { percent: 18, under: 0 } })).toBe(
      "Every wedding keeps our 18% margin",
    );
    expect(marginFinding({ ...MARGINS, target: null })).toBe("What our weddings leave us");
    expect(marginNote(MARGINS)).toBeNull();
    expect(marginNote({ ...MARGINS, uncosted: 2, target: null })).toBe(
      "Two approved lines have no cost yet, so they aren’t counted. A Super Admin can set our target in Settings, under Rules.",
    );
    expect(marginNote({ ...MARGINS, marginPercent: null })).toBe(
      "Nothing that was approved has a cost yet.",
    );
  });

  it("say how many of the vendors chosen have signed, and who is late", () => {
    const summary = { vendors: 9, chosen: 5, signed: 3, withLate: 1, latePayments: 2 };
    expect(vendorsFinding(summary)).toBe("Three of five vendors chosen have signed");
    expect(vendorsFinding({ ...summary, signed: 0 })).toBe("No vendor chosen has signed yet");
    expect(vendorsFinding({ ...summary, chosen: 0, signed: 0 })).toBe("No vendor is chosen yet");
    expect(vendorsNote(summary)).toBe(
      "One is late with what they bring. Two vendors have a bill we owe.",
    );
    expect(vendorsNote({ ...summary, withLate: 0, latePayments: 0 })).toBe(
      "Nobody is late with what they bring.",
    );
    expect(vendorsNote({ ...summary, chosen: 0 })).toBeNull();
  });

  it.each([
    [8, 2, "1 in 4 requests ends in a booking"],
    [8, 0, "No request is a booking yet"],
    [8, 8, "Every request became a booking"],
    [8, 7, "Most requests become bookings"],
  ])("say of %i requests and %i bookings: %s", (requests, booked, finding) => {
    const summary = { requests, booked, visited: 0, offered: 0, accepted: 0 };
    expect(hotelRequestsFinding({ ...summary, usualHoursToReply: null })).toBe(finding);
  });

  it.each([
    [null, null],
    [0, "A client usually hears from us within the hour."],
    [1, "A client usually hears from us in one hour."],
    [30, "A client usually hears from us in 30 hours."],
    [72, "A client usually hears from us in three days."],
  ])("say how long a client waits: %s hours", (usualHoursToReply, note) => {
    const summary = { requests: 1, visited: 0, offered: 0, accepted: 0, booked: 0 };
    expect(hotelRequestsNote({ ...summary, usualHoursToReply })).toBe(note);
  });
});
