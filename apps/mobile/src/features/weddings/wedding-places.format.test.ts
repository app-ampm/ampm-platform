import type { WeddingHotel, WeddingHotelRole } from "@ampm/core";

import { likelyRole, roleNote, venueLine } from "./wedding-places.format";

const hotel = (id: string, name: string, role: WeddingHotelRole): WeddingHotel => ({
  id,
  hotel: { id: `hotel-${id}`, name, destinationName: "Udaipur" },
  role,
  notes: null,
});
const PAVILION = hotel("1", "The Lake Pavilion", "primary");
const HAVELI = hotel("2", "Amber Haveli", "overflow");

describe("what a hotel is to a wedding (D-311)", () => {
  it("is most likely the main one, until there is one", () => {
    expect(likelyRole([])).toBe("primary");
    expect(likelyRole([HAVELI])).toBe("primary");
    expect(likelyRole([PAVILION])).toBe("overflow");
  });

  it("says what a choice does to the main hotel, and nothing when it does nothing", () => {
    const both = [PAVILION, HAVELI];
    const moved = "It takes over from The Lake Pavilion, which stays on for extra rooms.";
    expect(roleNote("primary", both)).toBe(moved);
    expect(roleNote("primary", both, HAVELI)).toBe(moved);
    expect(roleNote("venue_only", both, PAVILION)).toBe("The wedding then has no main hotel.");
    expect(roleNote("primary", both, PAVILION)).toBeUndefined();
    expect(roleNote("overflow", both, HAVELI)).toBeUndefined();
    expect(roleNote("primary", [HAVELI], HAVELI)).toBeUndefined();
  });
});

describe("venueLine", () => {
  const lawn = { id: "3", name: "Lawn", notes: null };

  it("says where a venue is and how many it holds, as far as either is known", () => {
    expect(venueLine({ ...lawn, address: "Ghat Road", capacity: 1200 })).toBe(
      "Ghat Road. Holds 1,200",
    );
    expect(venueLine({ ...lawn, address: null, capacity: 90 })).toBe("Holds 90");
    expect(venueLine({ ...lawn, address: null, capacity: null })).toBeUndefined();
  });
});
