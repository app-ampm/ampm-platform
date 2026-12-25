import { giveNumbersRequest } from "@ampm/core";

import { checkNumbers, draftToGive, fieldsFor, giveBody, guestsIn } from "./give-form";
import { givenFixture, LAST_ID, NOBODY, numbersFixture, PLATES } from "./given-numbers.fixtures";

const HALDI = numbersFixture();

describe("the form for a function’s numbers", () => {
  it("opens with those who come by now, for whoever was told last", () => {
    const draft = draftToGive(HALDI);
    expect(draft).toMatchObject({
      numbers: { veg: "14", non_veg: "6", jain: "2", vegan: "0", unknown: "0", children: "5" },
      givenTo: "The hotel, banquets",
    });
    expect(guestsIn(draft)).toBe(22);
    expect(draftToGive(numbersFixture({ given: [] })).givenTo).toBe("The hotel");
  });

  it("asks for what every hotel asks, and for what somebody eats now or was cooked for before", () => {
    const always = ["veg", "non_veg", "jain", "children", "infants"];
    expect(fieldsFor(HALDI)).toEqual(always);
    const vegan = { ...PLATES, diets: [{ diet: "vegan" as const, guests: 20 }] };
    const before = numbersFixture({ given: [givenFixture({ plates: vegan })] });
    const unasked = { ...PLATES, diets: [{ diet: null, guests: 20 }] };
    expect(fieldsFor({ ...before, now: unasked })).toEqual([
      ...["veg", "non_veg", "jain", "vegan", "unknown"],
      ...["children", "infants"],
    ]);
  });

  it("holds a save until every number is one and the small ones are among the guests", () => {
    const draft = draftToGive(HALDI);
    const errors = (numbers: Partial<typeof draft.numbers>, givenTo = "The hotel") =>
      Object.entries(checkNumbers({ givenTo, numbers: { ...draft.numbers, ...numbers } })).flatMap(
        ([field, message]) => (message === undefined ? [] : [field]),
      );
    expect(errors({})).toEqual([]);
    expect(errors({ veg: "", jain: " 3 " })).toEqual([]);
    expect(errors({ veg: "ten", jain: "1.5" })).toEqual(["veg", "jain"]);
    expect(errors({ children: "20", infants: "3" })).toEqual(["children"]);
    expect(errors({}, "  ")).toEqual(["givenTo"]);
  });

  it("sends the numbers with the last ones that were seen, and zero for a function that is off", () => {
    const body = giveBody(HALDI, { ...draftToGive(HALDI), givenTo: " Banquets " });
    expect(body).toEqual({
      functionId: HALDI.id,
      givenTo: "Banquets",
      diets: [
        { diet: "veg", guests: 14 },
        { diet: "non_veg", guests: 6 },
        { diet: "jain", guests: 2 },
      ],
      children: 5,
      infants: 0,
      after: LAST_ID,
    });
    expect(giveNumbersRequest.parse(body)).toEqual(body);
    const off = numbersFixture({ isOff: true, now: NOBODY });
    expect(giveBody(off, draftToGive(off))).toMatchObject({ diets: [], children: 0 });
  });
});
