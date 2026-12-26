import { categoryDrawing } from "./budget-art";
import { ASKED, BUDGET, budgetOf, PALACE_LINE } from "./family-budget.fixtures";
import { LATER, PAID_PART, PAYMENTS, TO_PAY } from "./family-payment.fixtures";
import {
  categoryShares,
  familyAccount,
  moneyHeadline,
  moneyParts,
  waitingPayment,
} from "./family-money";

const rupees = (amount: number) => ({ minor: amount * 100, currency: "INR" as const });
const NOTHING = { milestones: [] };
const SAID = { ...TO_PAY, saidPaidAt: "2026-12-22T06:30:00.000Z" };

describe("what the wedding comes to, in a sentence", () => {
  it("says how much is paid, of what is planned", () => {
    expect(moneyHeadline(BUDGET, PAYMENTS)).toEqual({
      title: "₹8.5 lakh paid",
      of: "of ₹42.4 lakh planned",
    });
  });

  it("counts from what is approved once that is more, or the plan is not shown to them", () => {
    const over = budgetOf([{ ...PALACE_LINE, estimate: rupees(3_000_000) }]);
    expect(moneyHeadline(over, NOTHING)).toEqual({
      title: "Nothing paid yet",
      of: "of ₹38.5 lakh approved",
    });
    const hidden = budgetOf([PALACE_LINE], { showsPlanned: false });
    expect(moneyHeadline(hidden, PAYMENTS).of).toBe("of ₹38.5 lakh approved");
  });

  it("says no whole that is less than what they paid", () => {
    const small = budgetOf([{ ...PALACE_LINE, estimate: rupees(100), approved: null }]);
    expect(moneyHeadline(small, PAYMENTS)).toEqual({ title: "₹8.5 lakh paid", of: null });
    expect(moneyHeadline(budgetOf([]), NOTHING)).toEqual({ title: "Nothing paid yet", of: null });
  });
});

describe("the bar in four parts", () => {
  const valuesOf = (...given: Parameters<typeof moneyParts>) =>
    moneyParts(...given).map(({ key, value }) => [key, value / 100]);

  it("adds up to the plan, counting no rupee twice", () => {
    expect(valuesOf(BUDGET, PAYMENTS)).toEqual([
      ["paid", 850_000],
      ["due", 650_000],
      ["approved", 2_350_000],
      ["open", 390_000],
    ]);
  });

  it("never goes below nothing where more was asked for than is approved or planned", () => {
    expect(valuesOf(budgetOf([]), PAYMENTS)).toEqual([
      ["paid", 850_000],
      ["due", 650_000],
      ["approved", 0],
      ["open", 0],
    ]);
  });

  it("says approved only of all they approved: once an invoice is out the rest is to pay later", () => {
    const labels = (payments: Parameters<typeof moneyParts>[1]) =>
      moneyParts(BUDGET, payments).map(({ label }) => label);
    expect(labels(NOTHING)[2]).toBe("Approved, ₹38.5 lakh");
    expect(labels(PAYMENTS)[2]).toBe("To pay later, ₹23.5 lakh");
  });

  it("speaks each amount in full", () => {
    expect(moneyParts(BUDGET, PAYMENTS)[1]).toMatchObject({
      label: "Due now, ₹6.5 lakh",
      spoken: "Due now, ₹6,50,000",
    });
  });
});

describe("the payment that waits", () => {
  it("is the first with an invoice, before one they said is paid", () => {
    expect(waitingPayment([PAID_PART, TO_PAY, LATER])).toBe(TO_PAY);
    const next = { ...TO_PAY, id: "next" };
    expect(waitingPayment([SAID, next])).toBe(next);
    expect(waitingPayment([SAID, LATER])).toBe(SAID);
    expect(waitingPayment([PAID_PART, LATER])).toBeNull();
  });
});

describe("what it came to in the end (D-428)", () => {
  it("counts what they were billed, and names what is still to pay", () => {
    const account = familyAccount([PAID_PART, TO_PAY, LATER]);
    expect(account).toMatchObject({ billed: 150_000_000, chip: { label: "₹6,50,000 left" } });
    expect(account?.line).toBe("“Before the invitations go” is due 4 Jan 2027.");
    expect(familyAccount([{ ...TO_PAY, dueDate: null }])?.line).toMatch(/is still to pay\.$/);
  });

  it("says when all of it is paid, and nothing where nobody was billed", () => {
    expect(familyAccount([PAID_PART])).toMatchObject({
      billed: 50_000_000,
      chip: { label: "All paid", tone: "success" },
    });
    expect(familyAccount([LATER])).toBeNull();
  });
});

describe("a category's bar", () => {
  it("is measured against the largest, and against its own plan", () => {
    const [palace, decor] = BUDGET.byCategory.map(categoryShares(BUDGET));
    expect(palace).toEqual({
      value: 0.9625,
      ofOwn: 0.9625,
      mark: 1,
      words: "₹38,50,000 approved of ₹40,00,000 planned",
    });
    expect(decor).toMatchObject({ value: 0, mark: 0.06, words: expect.stringMatching(/^nothing/) });
  });

  it("says nothing of a plan they don’t see", () => {
    const hidden = budgetOf([PALACE_LINE, { ...ASKED.line, estimate: null }], {
      showsPlanned: false,
    });
    const [palace, decor] = hidden.byCategory.map(categoryShares(hidden));
    expect(palace).toEqual({ value: 1, ofOwn: 1, mark: undefined, words: "₹38,50,000 approved" });
    expect(decor).toMatchObject({ value: 0, mark: undefined, words: "nothing approved yet" });
  });
});

it("draws a category by the words in its name", () => {
  const names = ["Venue and rooms", "Food and drink", "Décor", "Photography", "Other"];
  expect(names.map(categoryDrawing)).toEqual(["lake", "thali", "wedding", "photo", "garden"]);
});
