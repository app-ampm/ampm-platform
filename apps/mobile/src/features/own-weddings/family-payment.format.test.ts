import {
  familyPaymentChip,
  familyPaymentStanding,
  howPaid,
  whichPart,
} from "./family-payment.format";
import { LATER, TO_PAY } from "./family-payment.fixtures";

const NOW = new Date("2026-12-22T06:30:00.000Z");
const AFTER = new Date("2027-01-05T06:30:00.000Z");
const nothing = { minor: 0, currency: "INR" } as const;

describe("one payment as the family reads it (CP-25, D-325)", () => {
  it.each([
    [TO_PAY, NOW, "To pay", "₹3,50,000 has come so far. Please pay the rest by 4 Jan 2027."],
    [{ ...TO_PAY, received: nothing }, NOW, "To pay", "Please pay it by 4 Jan 2027."],
    [
      { ...TO_PAY, received: nothing },
      AFTER,
      "Late",
      "It was due on 4 Jan 2027. If you’ve paid it, tell AMPM and they’ll look for it.",
    ],
    [{ ...TO_PAY, status: "paid" as const }, AFTER, "Paid", "All of it is paid. Thank you."],
    [
      LATER,
      NOW,
      "Not yet",
      "AMPM tells you how much it is nearer the day. You don’t need to do anything until AMPM sends its invoice.",
    ],
    [
      { ...TO_PAY, status: "waived" as const },
      NOW,
      "Nothing to pay",
      "AMPM isn’t asking for this one.",
    ],
  ])("says where it stands and what they do next", (milestone, now, label, words) => {
    expect(familyPaymentChip(milestone, now).label).toBe(label);
    expect(familyPaymentStanding(milestone, now)).toBe(words);
  });

  it("says which part it is, and how they paid", () => {
    expect(whichPart(TO_PAY)).toBe("Payment 2 of 3 for your wedding");
    expect(whichPart({ position: 1, of: 1 })).toBe("The one payment for your wedding");
    expect(howPaid({ paidOn: "2026-12-21", method: "cheque" })).toBe("21 Dec 2026, by cheque");
  });
});
