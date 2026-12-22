import { describe, expect, it } from "vitest";

import { mostVenueGuests } from "./venue-guests";

describe("mostVenueGuests", () => {
  it("takes the larger of seated and standing", () => {
    expect(mostVenueGuests({ capacityBanquet: 300, capacityReception: 420 })).toBe(420);
    expect(mostVenueGuests({ capacityBanquet: 320, capacityReception: null })).toBe(320);
  });

  it("leaves theatre rows out, and says nothing when the hotel gave neither count", () => {
    const rowsOnly = { capacityBanquet: null, capacityReception: null, capacityTheatre: 600 };
    expect(mostVenueGuests(rowsOnly)).toBeNull();
  });
});
