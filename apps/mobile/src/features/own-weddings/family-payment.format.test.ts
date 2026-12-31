import {
  familyPaymentStanding,
  howPaid,
  partLeft,
  payHeading,
  paymentAbout,
  paymentDay,
  whichPart,
} from "./family-payment.format";
import { LATER, PAID_PART, TO_PAY } from "./family-payment.fixtures";

const NOW = new Date("2026-12-22T06:30:00.000Z");
const AFTER = new Date("2027-01-05T06:30:00.000Z");
const nothing = { minor: 0, currency: "INR" } as const;

describe("one payment as the family reads it (CP-25, D-325)", () => {
  it.each([
    [TO_PAY, NOW, "₹3,50,000 has come so far. Please pay the rest by 4 January 2027."],
    [{ ...TO_PAY, received: nothing }, NOW, "Please pay it by 4 January 2027."],
    [
      { ...TO_PAY, received: nothing },
      AFTER,
      "It was due on 4 January 2027. If you’ve paid it, say so here and AMPM looks for it.",
    ],
    [
      { ...TO_PAY, received: nothing, saidPaidAt: "2027-01-03T06:30:00.000Z" },
      AFTER,
      "You told AMPM on 3 January 2027 that it’s paid. They’re looking for it, and tell you once it has come.",
    ],
    [{ ...TO_PAY, dueDate: null }, NOW, "₹3,50,000 has come so far. It’s ready to be paid."],
    [{ ...TO_PAY, status: "paid" as const }, AFTER, "All of it is paid. Thank you."],
    [
      LATER,
      NOW,
      "AMPM tells you how much it is nearer the day. You don’t need to do anything until AMPM sends its invoice.",
    ],
    [{ ...TO_PAY, status: "waived" as const }, NOW, "AMPM isn’t asking for this one."],
  ])("says where it stands and what they do next", (milestone, now, words) => {
    expect(familyPaymentStanding(milestone, now)).toBe(words);
  });

  it("says its day in the list of them all (D-326)", () => {
    const saidPaidAt = "2026-12-21T06:30:00.000Z";
    const days = [
      PAID_PART,
      { ...PAID_PART, payments: [] },
      TO_PAY,
      { ...TO_PAY, saidPaidAt },
      LATER,
      { ...LATER, status: "waived" as const },
    ].map((milestone) => paymentDay(milestone, NOW));
    expect(days).toEqual([
      "Paid 28 October",
      "Paid",
      "Due 4 January",
      "AMPM is checking",
      "No day yet",
      "Nothing to pay",
    ]);
    expect(paymentDay(TO_PAY, AFTER)).toBe("Late, due 4 January");
  });

  it("says what is left only of one that has come in part", () => {
    expect(partLeft(TO_PAY)).toBe("₹6,50,000 left");
    expect([{ ...TO_PAY, received: nothing }, PAID_PART, LATER].map(partLeft)).toEqual([
      null,
      null,
      null,
    ]);
  });

  it("asks for what is left, by its day or since it", () => {
    expect(payHeading(TO_PAY, NOW)).toBe("Pay ₹6,50,000 by 4 January");
    expect(payHeading(TO_PAY, AFTER)).toBe("Pay ₹6,50,000, due since 4 January");
    expect(payHeading({ ...TO_PAY, dueDate: null }, NOW)).toBe("Pay ₹6,50,000");
    expect(paymentAbout(TO_PAY, NOW)).toBe(
      "Before the invitations go. Payment 2 of 3, by 4 January",
    );
    expect(paymentAbout(PAID_PART, NOW)).toBe("Payment 1 of 3 for your wedding");
  });

  it("says which part it is, and how they paid", () => {
    expect(whichPart(TO_PAY)).toBe("Payment 2 of 3 for your wedding");
    expect(whichPart({ position: 1, of: 1 })).toBe("The one payment for your wedding");
    expect(howPaid({ paidOn: "2026-12-21", method: "cheque" })).toBe("21 December 2026, by cheque");
  });
});
