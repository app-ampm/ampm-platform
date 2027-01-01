import { BUDGET, budgetOf, PALACE_LINE } from "./family-budget.fixtures";
import { LATER, PAID_PART, PAYMENTS, TO_PAY } from "./family-payment.fixtures";
import {
  budgetHeadline,
  categoryWords,
  familyAccount,
  moneyParts,
  waitingPayment,
} from "./family-money";

const rupees = (amount: number) => ({ minor: amount * 100, currency: "INR" as const });
const NOTHING = { milestones: [] };
const NOW = new Date("2026-12-22T06:30:00.000Z");
const SAID = { ...TO_PAY, saidPaidAt: "2026-12-22T06:30:00.000Z" };

describe("what the wedding comes to, over its budget", () => {
  it("is the whole plan, and how much of it is paid", () => {
    expect(budgetHeadline(BUDGET, PAYMENTS)).toEqual({
      title: "₹42,40,000",
      line: "Your whole budget. ₹8,50,000 is paid.",
    });
  });

  it("counts from what is approved once that is more, or the plan is not shown to them", () => {
    const over = budgetOf([{ ...PALACE_LINE, estimate: rupees(3_000_000) }]);
    expect(budgetHeadline(over, NOTHING)).toEqual({
      title: "₹38,50,000",
      line: "What you’ve approved so far. Nothing is paid yet.",
    });
    const hidden = budgetOf([PALACE_LINE], { showsPlanned: false });
    expect(budgetHeadline(hidden, PAYMENTS).line).toBe(
      "What you’ve approved so far. ₹8,50,000 is paid.",
    );
  });

  it("says no whole that is less than what they paid", () => {
    const small = budgetOf([{ ...PALACE_LINE, estimate: rupees(100), approved: null }]);
    expect(budgetHeadline(small, PAYMENTS)).toEqual({ title: "₹8,50,000 paid", line: null });
    expect(budgetHeadline(budgetOf([]), NOTHING)).toEqual({ title: "Your budget", line: null });
  });
});

describe("the bar in its parts", () => {
  const partsOf = (
    budget: Parameters<typeof moneyParts>[0],
    payments: Parameters<typeof moneyParts>[1],
    now = NOW,
  ) => moneyParts(budget, payments, now).map(({ label, value }) => [label, value / 100]);

  it("adds up to the plan, counting no rupee twice", () => {
    expect(partsOf(BUDGET, PAYMENTS)).toEqual([
      ["Paid", 850_000],
      ["Due by 4 January", 650_000],
      ["Approved, to pay later", 2_350_000],
      ["Not decided", 390_000],
    ]);
  });

  it("leaves out what there is nothing of", () => {
    const little = budgetOf([{ ...PALACE_LINE, estimate: rupees(1_000_000), approved: null }]);
    expect(partsOf(little, PAYMENTS)).toEqual([
      ["Paid", 850_000],
      ["Due by 4 January", 650_000],
    ]);
  });

  it("says approved only of all they approved: once an invoice is out the rest is to pay later", () => {
    expect(partsOf(BUDGET, NOTHING)[0]).toEqual(["Approved", 3_850_000]);
  });

  it("names no day for two invoices with a day each, nor once the day has passed", () => {
    const dueOf = (payments: Parameters<typeof moneyParts>[1], now?: Date) =>
      partsOf(BUDGET, payments, now)[1]?.[0];
    const next = { ...TO_PAY, id: "next", dueDate: "2027-01-20" };
    expect(dueOf({ milestones: [PAID_PART, TO_PAY, next] })).toBe("Due now");
    expect(dueOf(PAYMENTS, new Date("2027-01-05T06:30:00.000Z"))).toBe("Due now");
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
    expect(account?.line).toBe("“Before the invitations go” is due 4 January 2027.");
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

describe("how a category stands in its row", () => {
  const [palace, decor] = BUDGET.byCategory;

  it("says what is planned for it, and how much of that is open", () => {
    expect(palace && categoryWords(palace, true)).toEqual({
      amount: "₹40,00,000",
      standing: "₹1,50,000 not decided",
      spoken: "₹38,50,000 approved of ₹40,00,000 planned",
    });
    expect(decor && categoryWords(decor, true).standing).toBe("Nothing approved yet");
  });

  it("says when all of it is approved, or more than was planned", () => {
    const [sum] = budgetOf([{ ...PALACE_LINE, estimate: PALACE_LINE.approved }]).byCategory;
    expect(sum && categoryWords(sum, true).standing).toBe("Approved");
    const [more] = budgetOf([{ ...PALACE_LINE, estimate: rupees(3_000_000) }]).byCategory;
    expect(more && categoryWords(more, true)).toMatchObject({
      amount: "₹30,00,000",
      standing: "₹38,50,000 approved",
    });
  });

  it("says nothing of a plan they don’t see", () => {
    expect(palace && categoryWords(palace, false)).toEqual({
      amount: "₹38,50,000",
      standing: "Approved",
      spoken: "₹38,50,000 approved",
    });
    expect(decor && categoryWords(decor, false)).toEqual({
      amount: "Not yet",
      standing: "Nothing approved yet",
      spoken: "nothing approved yet",
    });
  });
});
