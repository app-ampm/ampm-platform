import { functionLook } from "./function-look";
import { PHOTO_FADES, SIDE_FADE } from "./photo-fades";
import { placePhoto } from "./photos";

describe("placePhoto", () => {
  it.each([
    ["Udaipur", "lake"],
    ["Jaipur", "arches2"],
    ["Jodhpur", "pavilion"],
    ["North Goa", "tree2"],
    ["Kerala backwaters", "tree"],
    ["Mussoorie", "mandap"],
  ])("shows %s as %s", (place, photo) => {
    expect(placePhoto(place)).toBe(photo);
  });

  it("shows one photograph for a place without its own, or none at all", () => {
    expect(placePhoto("Somewhere new")).toBe("lake2");
    expect(placePhoto(null)).toBe("lake2");
    expect(placePhoto(undefined)).toBe("lake2");
  });
});

describe("functionLook", () => {
  it.each([
    ["mehendi", "arches"],
    ["haldi", "tree2"],
    ["sangeet", "mandap"],
    ["ceremony", "pavilion"],
    ["reception", "mandap2"],
  ])("shows a function of the kind %s as %s", (key, photo) => {
    expect(functionLook({ key }).photo).toBe(photo);
  });
});

describe("the fades", () => {
  it.each([...Object.entries(PHOTO_FADES), ["side", SIDE_FADE] as const])(
    "%s runs one way, and every stop is a share of the picture",
    (_, stops) => {
      const places = stops.map(([at]) => at);
      expect(places).toEqual([...places].sort((a, b) => a - b));
      expect(stops.flat().every((value) => value >= 0 && value <= 1)).toBe(true);
    },
  );
});
