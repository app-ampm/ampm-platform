import { givenWords, numbersStanding } from "./given-numbers.format";
import { givenFixture, NOBODY, numbersFixture, PLATES } from "./given-numbers.fixtures";

describe("numbersStanding", () => {
  const standing = (overrides: Parameters<typeof numbersFixture>[0]) =>
    numbersStanding(numbersFixture(overrides));

  it("says how many more or fewer come than the hotel was told, and what of", () => {
    expect(standing({})).toEqual({
      tone: "danger",
      label: "2 more now",
      detail: "2 more Jain",
    });
    const fewer = { guests: 19, diets: [{ diet: "veg" as const, guests: 19 }], children: 4 };
    expect(standing({ now: { ...PLATES, ...fewer } })).toEqual({
      tone: "danger",
      label: "1 fewer now",
      detail: "5 more veg, 6 fewer non-veg, 1 fewer child",
    });
  });

  it("tells a change of food from a change of guests", () => {
    const now = { ...PLATES, diets: [{ diet: null, guests: 20 }] };
    expect(standing({ now })).toMatchObject({
      label: "Food changed",
      detail: "14 fewer veg, 6 fewer non-veg, 20 more whose food isn’t known",
    });
  });

  it("is still right while nothing changed, and not given before the first", () => {
    expect(standing({ now: PLATES })).toMatchObject({ tone: "success", label: "Still right" });
    expect(standing({ given: [] })).toMatchObject({ tone: "neutral", label: "Not given yet" });
  });

  it("asks to tell the hotel of a function that is off, until it knows", () => {
    const off = { isOff: true, now: NOBODY };
    expect(standing(off)).toMatchObject({
      tone: "danger",
      detail: "They still cook for it. Tell them.",
    });
    const told = [givenFixture({ plates: NOBODY }), givenFixture()];
    expect(standing({ ...off, given: told })).toMatchObject({
      tone: "neutral",
      detail: "They know.",
    });
  });
});

it("says what was given, on which day and to whom", () => {
  expect(givenWords(givenFixture(), new Date("2026-11-09T06:30:00.000Z"))).toBe(
    "20 on 5 Nov, to The hotel, banquets",
  );
});
