import { describe, expect, it } from "vitest";

import { hotelVenueType } from "./hotels.js";

/*
 * The client venue types in Slice 3 (D-178): the enum widens (a client contract change, shipped API and
 * web back to back). The client room and venue views are tested in hotel-detail-client.test.ts.
 */

describe("hotelVenueType", () => {
  it("appends the five fact-sheet kinds after other, as PostgreSQL holds them", () => {
    expect(hotelVenueType.options).toEqual([
      "ballroom",
      "lawn",
      "poolside",
      "rooftop",
      "courtyard",
      "beach",
      "other",
      "terrace",
      "garden",
      "amphitheatre",
      "meeting_room",
      "lounge",
    ]);
  });
});
