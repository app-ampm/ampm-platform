import { askedSize } from "./asked-size";
import { BAND, budgetOf, FLOWERS, HALL, PHOTOS_AGREED, rupees } from "./wedding-budget.test-utils";

const LOOK_AGAIN = "Once they say yes, everyone it touches is asked to look again.";
/** ₹10,00,000 of the hall agreed to, planned anew at this much; the whole budget comes to ₹16,50,000. */
const hallAt = (amount: number) => ({ ...HALL, estimate: rupees(amount) });
const sizeOf = (amount: number, decidesVeryLarge = false) =>
  askedSize(budgetOf([FLOWERS, hallAt(amount), BAND]), [HALL.id], decidesVeryLarge);

describe("how far a question to the family goes (R18, D-327)", () => {
  it("says nothing of a small change, a first amount, or nothing chosen", () => {
    expect(sizeOf(1_050_000)).toBeNull();
    const budget = budgetOf([FLOWERS, hallAt(1_300_000), BAND]);
    expect(askedSize(budget, [FLOWERS.id], false)).toBeNull();
    expect(askedSize(budget, [], false)).toBeNull();
  });

  it("AC-25.2: says beforehand that a yes to a large one has others look again", () => {
    expect(sizeOf(1_100_000)).toEqual({
      isBlocked: false,
      title: "This is a large change",
      text: LOOK_AGAIN,
    });
  });

  it("leaves one above fifteen percent of everything to a Super Admin", () => {
    expect(sizeOf(1_300_000)).toEqual({
      isBlocked: true,
      title: "A Super Admin has to ask this",
      text: "It moves the whole budget by 18.2%. Above 15%, a Super Admin asks the family.",
    });
    expect(sizeOf(1_300_000, true)).toEqual({
      isBlocked: false,
      title: "This moves the whole budget by 18.2%",
      text: LOOK_AGAIN,
    });
  });

  it("weighs a vendor's price, not what was planned (D-332)", () => {
    const budget = budgetOf([HALL, PHOTOS_AGREED]);
    const at = (amount: number) =>
      askedSize(budget, [PHOTOS_AGREED.id], false, new Map([[PHOTOS_AGREED.id, rupees(amount)]]));
    expect(askedSize(budget, [PHOTOS_AGREED.id], false)).toBeNull();
    expect(at(370_000)).toBeNull();
    expect(at(450_000)?.title).toBe("This is a large change");
    expect(at(600_000)?.isBlocked).toBe(true);
  });

  it("counts what the family is deciding on already", () => {
    const deciding = {
      ...BAND,
      approved: rupees(250_000),
      agreed: rupees(250_000),
      estimate: rupees(500_000),
    };
    const budget = budgetOf([FLOWERS, hallAt(1_050_000), deciding]);
    expect(askedSize(budget, [HALL.id], false)?.text).toBe(
      "With what they’re deciding on already, it moves the whole budget by 18.2%. Above 15%, a Super Admin asks the family.",
    );
  });
});
