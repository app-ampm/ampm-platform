import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import { TODAY } from "../weddings/weddings.test-utils";
import {
  billAmount,
  countIn,
  dueBillChip,
  dueBillSummary,
  dueMilestoneChip,
  dueMilestoneSummary,
  milestoneAmount,
  openingView,
  owedSums,
} from "./owed.format";
import { LATE_BILL, LATE_PART, NO_VIEWS } from "./wedding-payments.test-utils";

const NOW = new Date(TODAY);
const holding = (count: number, owed: number) => ({ count, owed: rupees(owed) });

describe("what is owed over every wedding (Admin-Payments)", () => {
  it("opens on what is late, or else on the first view that holds something to pay", () => {
    expect(openingView(undefined)).toBe("late");
    expect(openingView({ ...NO_VIEWS, soon: holding(2, 10), late: holding(1, 5) })).toBe("late");
    expect(openingView({ ...NO_VIEWS, later: holding(1, 5), paid: 9 })).toBe("later");
    expect(openingView({ ...NO_VIEWS, paid: 9 })).toBe("late");
  });

  it("counts each view, and adds what is late to what is due soon", () => {
    const views = { ...NO_VIEWS, late: holding(1, 600), soon: holding(2, 400), paid: 3 };
    expect([countIn(views, "soon"), countIn(views, "paid"), countIn(undefined, "late")]).toEqual([
      2,
      3,
      undefined,
    ]);
    expect(owedSums(views).both).toEqual(rupees(1000));
  });

  const SOON = { ...LATE_PART, dueDate: "2026-12-01" };
  it.each([
    ["late", LATE_PART, "Five days late"],
    ["part paid", SOON, "Part paid"],
    [
      "said to be paid",
      { ...LATE_PART, saidPaidAt: "2026-11-30T06:30:00.000Z" },
      "They say it’s paid",
    ],
    ["not paid", { ...SOON, received: rupees(0) }, "Not paid yet"],
    [
      "never asked for",
      { ...SOON, status: "pending" as const, invoiceNumber: null, received: rupees(0) },
      "Not asked for yet",
    ],
    ["paid", { ...LATE_PART, status: "paid" as const }, "Paid"],
  ])("says where a client's stands: %s", (_when, milestone, label) => {
    expect(dueMilestoneChip(milestone, NOW).label).toBe(label);
  });

  it("shows what is still to come, and all of it once it is paid", () => {
    expect(milestoneAmount(LATE_PART)).toEqual(rupees(600_000));
    expect(milestoneAmount({ ...LATE_PART, amount: null })).toBeNull();
    expect(billAmount(LATE_BILL)).toEqual(rupees(60_000));
    expect(billAmount({ ...LATE_BILL, status: "paid", paid: rupees(120_000) })).toEqual(
      rupees(120_000),
    );
    expect(dueBillChip(LATE_BILL, NOW).label).toBe("Three days late");
  });

  it("reads each row out whole", () => {
    expect(dueMilestoneSummary(LATE_PART, NOW)).toBe(
      "Ananya & Kabir, Before the invitations go, SAMPLE/26-27/014, due 1 November 2026, ₹6,00,000, Five days late",
    );
    expect(dueMilestoneSummary({ ...SOON, amount: null, dueDate: null }, NOW)).toContain(
      "no day yet, The rest",
    );
    expect(dueBillSummary(LATE_BILL, NOW)).toBe(
      "Marigold Lane, invoice ML-88, Ananya & Kabir, due 3 November 2026, we pay ₹60,000, Three days late",
    );
  });
});
