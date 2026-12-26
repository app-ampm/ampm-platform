import { describe, expect, it } from "vitest";

import { cityWords, journeyName, journeyWithCity } from "./journey-words";
import type { Journey } from "./schemas";

type Said = Pick<Journey, "direction" | "mode" | "number" | "from" | "to">;

const FLIGHT: Said = {
  ...{ direction: "arrival", mode: "flight", number: "6E 2131" },
  ...{ from: "Mumbai", to: "Udaipur" },
};
const HOME: Said = { ...FLIGHT, direction: "departure", from: "Udaipur", to: "Mumbai" };

describe("a journey in words (D-386)", () => {
  it.each<[Said, string, string | null, string]>([
    [FLIGHT, "6E 2131", "From Mumbai", "6E 2131 from Mumbai"],
    [HOME, "6E 2131", "To Mumbai", "6E 2131 to Mumbai"],
    [
      { ...FLIGHT, mode: "train", number: "12963", from: "Delhi" },
      "Train 12963",
      "From Delhi",
      "Train 12963 from Delhi",
    ],
    [
      { ...FLIGHT, number: null, from: null },
      "Flight, no number yet",
      null,
      "Flight, no number yet",
    ],
    [
      { ...FLIGHT, mode: "road", number: null, from: "Jaipur" },
      "By road",
      "From Jaipur",
      "By road from Jaipur",
    ],
  ])("names what they are on, and where from or to", (journey, name, city, both) => {
    expect(journeyName(journey)).toBe(name);
    expect(cityWords(journey)).toBe(city);
    expect(journeyWithCity(journey)).toBe(both);
  });
});
