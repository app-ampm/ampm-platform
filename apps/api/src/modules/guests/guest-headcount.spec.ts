import { describe, expect, it } from "vitest";

import { functionHeadcountOf, type AnswerCount } from "./guest-headcount.js";

const SANGEET = {
  id: "s",
  name: "Sangeet",
  kind: "sangeet",
  date: "2027-02-13",
  startTime: "19:30",
};
const row = (more: Partial<AnswerCount>): AnswerCount => ({
  functionId: "s",
  status: "attending",
  diet: "veg",
  ageBand: "adult",
  guests: 1,
  ...more,
});

describe("a function's headcount (D-359)", () => {
  const counts = [
    row({ guests: 4 }),
    row({ diet: "jain", guests: 2 }),
    row({ diet: null, ageBand: "child", guests: 3 }),
    row({ diet: null, ageBand: "infant" }),
    row({ status: "not_attending", diet: "non_veg", guests: 5 }),
    row({ status: "tentative", ageBand: "child", guests: 2 }),
    row({ status: "no_response", diet: null, guests: 7 }),
    row({ functionId: "h", guests: 90 }),
  ];

  it("counts its own guests by what they answered, and a maybe never as coming", () => {
    expect(functionHeadcountOf(SANGEET, counts)).toMatchObject({
      ...SANGEET,
      invited: 24,
      coming: 10,
      notComing: 5,
      maybe: 2,
      noReply: 7,
    });
  });

  it("says what those who come will eat, and how many are children", () => {
    const { diets, children, infants } = functionHeadcountOf(SANGEET, counts);
    expect(diets).toEqual([
      { diet: "veg", guests: 4 },
      { diet: "jain", guests: 2 },
      { diet: null, guests: 4 },
    ]);
    expect([children, infants]).toEqual([3, 1]);
  });

  it("is the same whatever order the answers come in, and nought when nobody is asked", () => {
    expect(functionHeadcountOf(SANGEET, [...counts].reverse())).toEqual(
      functionHeadcountOf(SANGEET, counts),
    );
    expect(functionHeadcountOf(SANGEET, [])).toMatchObject({ invited: 0, coming: 0, diets: [] });
  });
});
