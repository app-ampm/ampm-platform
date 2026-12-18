import { describe, expect, it } from "vitest";

import {
  publicDestinationCard,
  publicDestinationParam,
  publicDestinationView,
} from "./public-destinations.js";

const UDAIPUR = {
  slug: "udaipur",
  name: "Udaipur",
  region: "Rajasthan",
  state: "Rajasthan",
  description: "Lakes and palaces",
};

describe("public destinations (PUB-04, D-241)", () => {
  it("keeps a card to its public fields, refusing anything internal", () => {
    expect(publicDestinationCard.parse(UDAIPUR)).toEqual(UDAIPUR);
    expect(publicDestinationCard.safeParse({ ...UDAIPUR, status: "active" }).success).toBe(false);
  });

  it("shows a showcase hotel as its name and cover only", () => {
    const view = {
      ...UDAIPUR,
      bestSeason: null,
      gettingThere: null,
      hotels: [{ name: "Lake Palace", coverUrl: null }],
    };
    expect(publicDestinationView.parse(view)).toEqual(view);
    expect(
      publicDestinationView.safeParse({
        ...view,
        hotels: [{ name: "Lake Palace", coverUrl: null, internalRating: 4 }],
      }).success,
    ).toBe(false);
  });

  it("takes a slug only as lowercase words and hyphens", () => {
    expect(publicDestinationParam.safeParse({ slug: "north-goa" }).success).toBe(true);
    expect(publicDestinationParam.safeParse({ slug: "../etc" }).success).toBe(false);
    expect(publicDestinationParam.safeParse({ slug: "Udaipur" }).success).toBe(false);
  });
});
