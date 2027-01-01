import type { FunctionHeadcount } from "@ampm/core";

import {
  answerParts,
  answersTitle,
  plateRows,
  repliedOf,
  repliesWords,
  restWords,
  shownOf,
} from "./headcount.format";

/* The words and the sums of the headcount page (TW-52, D-359). */

const SANGEET: FunctionHeadcount = {
  id: "018f0000-0000-7000-8000-0000001a0022",
  name: "Sangeet",
  kind: "sangeet",
  date: "2027-02-13",
  startTime: "19:30",
  invited: 20,
  coming: 14,
  notComing: 2,
  maybe: 1,
  noReply: 3,
  diets: [
    { diet: "veg", guests: 6 },
    { diet: "jain", guests: 2 },
    { diet: "vegan", guests: 1 },
    { diet: "non_veg", guests: 4 },
    { diet: null, guests: 1 },
  ],
  children: 2,
  infants: 0,
};

it("counts the veg plates whole, and says again who among them needs more care", () => {
  expect(plateRows(SANGEET).map(({ label, guests }) => `${label} ${guests}`)).toEqual([
    "Veg 9",
    "Non-veg 4",
    "Jain, in veg 2",
    "Vegan, in veg 1",
    "Food not asked 1",
    "Children 2",
  ]);
});

it("gives every plate once: veg, non-veg and the others add up to those who come", () => {
  const plates = plateRows(SANGEET).filter(
    ({ key }) => !["jain", "vegan", "children"].includes(key),
  );
  expect(plates.reduce((sum, { guests }) => sum + guests, 0)).toBe(SANGEET.coming);
});

it("keeps veg, non-veg and children at nothing, and leaves the rest out", () => {
  const nobody = { diets: [], children: 0, infants: 0 };
  expect(plateRows(nobody).map(({ key }) => key)).toEqual(["veg", "non_veg", "children"]);
});

it("says who isn't coming or hasn't answered, and nothing once all are coming", () => {
  expect(restWords(SANGEET)).toBe("2 can’t come, 1 maybe, 3 to answer");
  expect(restWords({ notComing: 0, maybe: 0, noReply: 0 })).toBeNull();
});

it("has everybody who is asked under what they answered, once", () => {
  const parts = answerParts(SANGEET);
  expect(parts.map(({ label, guests }) => `${label} ${guests}`)).toEqual([
    "Coming 14",
    "Maybe 1",
    "Can’t come 2",
    "No answer yet 3",
  ]);
  expect(parts.reduce((sum, { guests }) => sum + guests, 0)).toBe(SANGEET.invited);
});

it("counts those who have answered for everything they are asked to", () => {
  expect(repliedOf({ invited: 342, coming: 251, waiting: 74 })).toEqual({
    replied: 268,
    invited: 342,
  });
});

it("shows the function chosen, and the first where it is gone or none was", () => {
  const haldi = { ...SANGEET, id: "018f0000-0000-7000-8000-0000001a0021", name: "Haldi" };
  expect(shownOf([haldi, SANGEET], SANGEET.id)).toBe(SANGEET);
  expect(shownOf([haldi, SANGEET], "gone")).toBe(haldi);
  expect(answersTitle(shownOf([haldi], null))).toBe("Answers for Haldi");
  expect(answersTitle(shownOf(undefined, null))).toBe("Answers");
});

it.each([
  [40, 22, 3, "22 of 40 people coming, 3 households to answer"],
  [40, 40, 0, "40 of 40 people coming, everybody has answered"],
  [0, 0, 0, "Nobody is asked to a function yet"],
])(
  "says where the replies stand: %d asked, %d coming, %d waiting",
  (invited, coming, waiting, words) => {
    const people = { invited, coming, waiting };
    expect(repliesWords({ people, households: { invited, waiting } })).toBe(words);
  },
);
