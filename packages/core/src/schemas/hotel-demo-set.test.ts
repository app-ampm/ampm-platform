import { describe, expect, it } from "vitest";

import { demoSetBreach, hotelDemoSetRequest } from "./hotel-demo-set";

const LIMITS = { maxDestinations: 3, maxHotelsPerDestination: 1 };
const place = (id: string, name: string) => ({ destinationId: id, destinationName: name });

describe("demoSetBreach", () => {
  it("lets a set within the limits through, and an empty one", () => {
    expect(demoSetBreach([place("u", "Udaipur"), place("g", "Goa")], LIMITS)).toBeNull();
    expect(demoSetBreach([], LIMITS)).toBeNull();
  });

  it("names too many destinations", () => {
    const four = ["a", "b", "c", "d"].map((id) => place(id, id.toUpperCase()));
    expect(demoSetBreach(four, LIMITS)).toBe(
      "The demo shows at most 3 destinations. This set has 4.",
    );
  });

  it("names the destination that holds too many hotels", () => {
    expect(demoSetBreach([place("u", "Udaipur"), place("u", "Udaipur")], LIMITS)).toBe(
      "The demo shows at most 1 hotel in each destination. Udaipur has 2.",
    );
    expect(
      demoSetBreach([place("u", "Udaipur"), place("u", "Udaipur")], {
        ...LIMITS,
        maxHotelsPerDestination: 2,
      }),
    ).toBeNull();
  });
});

describe("hotelDemoSetRequest", () => {
  const id = "018f0000-0000-7000-8000-000000000001";

  it("refuses a hotel named twice", () => {
    expect(hotelDemoSetRequest.safeParse({ hotelIds: [id, id] }).success).toBe(false);
    expect(hotelDemoSetRequest.safeParse({ hotelIds: [id] }).success).toBe(true);
    expect(hotelDemoSetRequest.safeParse({ hotelIds: [] }).success).toBe(true);
  });
});
