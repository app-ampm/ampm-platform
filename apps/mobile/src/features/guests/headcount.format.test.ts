import type { FunctionHeadcount } from "@ampm/core";

import { headcountSpoken, plateRows, repliesWords, restWords } from "./headcount.format";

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
  expect(headcountSpoken(SANGEET)).toContain("Sangeet. Sat 13 Feb, 19:30. 14 people coming");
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
