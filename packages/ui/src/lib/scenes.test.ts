import { sceneFor } from "./scenes";

describe("sceneFor", () => {
  it.each([
    ["Udaipur", "lake"],
    ["Jaipur", "haveli"],
    ["Jodhpur", "fort"],
    ["North Goa", "beach"],
    ["Mussoorie", "hills"],
    ["Kerala backwaters", "backwater"],
    ["Jaisalmer", "dunes"],
    ["Rishikesh", "ganga"],
    ["Coorg", "coffee"],
  ])("draws %s as the %s", (destination, scene) => {
    expect(sceneFor(destination)).toBe(scene);
  });

  it("falls back to the haveli for a place without a drawing, or none", () => {
    expect(sceneFor("Lucknow")).toBe("haveli");
    expect(sceneFor(null)).toBe("haveli");
    expect(sceneFor(undefined, "hotel-1")).toBe("haveli");
  });

  it("shares a place's drawings between its hotels, the same one for a hotel every time", () => {
    const hotels = Array.from({ length: 12 }, (_, index) => `hotel-${index}`);
    const scenes = hotels.map((hotel) => sceneFor("Udaipur", hotel));
    expect(new Set(scenes)).toEqual(new Set(["lake", "garden", "aravalli"]));
    expect(hotels.map((hotel) => sceneFor("Udaipur", hotel))).toEqual(scenes);
  });
});
