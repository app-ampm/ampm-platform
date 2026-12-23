import type { FamilyMilestone, FamilyMilestonePage, FamilyPayments, PayTo } from "@ampm/core";

/* Test fixtures for one payment as the family it is asked of reads it. */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000f${last.padStart(4, "0")}`;
const rupees = (amount: number) => ({ minor: amount * 100, currency: "INR" as const });

/** The second of three, asked for by 4 January, of which some has come. */
export const TO_PAY: FamilyMilestone = {
  id: id("2"),
  position: 2,
  of: 3,
  name: "Before the invitations go",
  amount: rupees(1_000_000),
  dueDate: "2027-01-04",
  status: "invoiced",
  received: rupees(350_000),
  saidPaidAt: null,
  invoice: {
    number: "SAMPLE/26-27/014",
    issueDate: "2026-12-20",
    dueDate: "2027-01-04",
    amount: rupees(1_000_000),
  },
  payments: [
    {
      id: id("a1"),
      amount: rupees(400_000),
      paidOn: "2026-12-21",
      method: "bank_transfer",
      givenBack: rupees(50_000),
    },
  ],
};

/** The first of the three, all of it paid. */
export const PAID_PART: FamilyMilestone = {
  ...TO_PAY,
  id: id("1"),
  position: 1,
  name: "To hold your dates",
  amount: rupees(500_000),
  dueDate: "2026-11-01",
  status: "paid",
  received: rupees(500_000),
  invoice: null,
  payments: [
    {
      id: id("a2"),
      amount: rupees(500_000),
      paidOn: "2026-10-28",
      method: "upi",
      givenBack: rupees(0),
    },
  ],
};

/** The rest, which nobody has put an amount on. */
export const LATER: FamilyMilestone = {
  ...TO_PAY,
  id: id("3"),
  position: 3,
  name: "Once the last bill is in",
  amount: null,
  dueDate: null,
  status: "pending",
  received: rupees(0),
  invoice: null,
  payments: [],
};

/** AMPM's account, as a setting would hold it: no bank has this code. */
export const PAY_TO: PayTo = {
  accountName: "AMPM Sample Account",
  bankName: "Sample Bank",
  accountNumber: "000000000000",
  ifsc: "SMPL0000000",
};

export const pageOf = (
  milestone: FamilyMilestone,
  payTo: PayTo | null = null,
): FamilyMilestonePage => ({
  wedding: { id: "018f0000-0000-7000-8000-0000000e0001", name: "Ananya & Kabir" },
  reference: "AMPM-2026-001",
  payTo,
  milestone,
});

/** All three together, as the budget reads them. */
export const PAYMENTS: FamilyPayments = {
  reference: "AMPM-2026-001",
  payTo: null,
  milestones: [PAID_PART, TO_PAY, LATER],
};
