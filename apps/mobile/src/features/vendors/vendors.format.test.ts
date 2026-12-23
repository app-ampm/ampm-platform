import {
  heardLine,
  ratingText,
  vendorDaysAnswer,
  vendorLine,
  vendorRowSummary,
  vendorScene,
  vendorsTitle,
} from "./vendors.format";
import { copperListed, framesListed, framesUnrated } from "./vendors.test-utils";

const HEARD = "2026-11-02T06:30:00.000Z";
const said = (status: "available" | "booked", isStale = false) => ({
  ...framesUnrated,
  availability: { status, verifiedAt: HEARD, isStale },
});

describe("the vendors' words", () => {
  it("says what they do and where, or how far they travel", () => {
    expect(vendorLine(framesListed)).toBe("Photography, Videography. Udaipur.");
    expect(vendorLine(copperListed)).toBe("Catering. All of Rajasthan.");
    expect(vendorLine({ ...copperListed, serviceArea: null })).toBe("Catering.");
  });

  it("answers for the days only when the list was asked about some", () => {
    expect(vendorDaysAnswer(framesUnrated)).toBeNull();
    expect(vendorDaysAnswer({ ...framesUnrated, availability: null })?.label).toBe("Not asked");
    expect(vendorDaysAnswer(said("booked"))?.label).toBe("Booked");
    expect(vendorDaysAnswer(said("available", true))?.label).toBe("Ask again");
  });

  it("reads a row aloud, with only the parts its reader has", () => {
    expect(vendorRowSummary(framesUnrated)).toBe(
      "Monsoon Frames, Photography, Videography, Udaipur, First choice",
    );
    expect(vendorRowSummary(framesListed)).toContain("rated 5 of 5");
    expect(vendorRowSummary(said("available"))).toContain("on those days: free");
  });

  it("counts them, and names a rating", () => {
    expect(vendorsTitle(undefined)).toBe("Vendors");
    expect(vendorsTitle({ total: 0, categories: [] })).toBe("No vendors");
    expect(vendorsTitle({ total: 1, categories: [] })).toBe("1 vendor");
    expect(ratingText(null)).toBe("—");
    expect(heardLine({ verifiedAt: HEARD, verifiedBy: { name: "Asha Verma" } })).toBe(
      "Heard 2 Nov 2026, by Asha Verma",
    );
  });

  it.each([
    ["Photography", "photo"],
    ["Catering", "thali"],
    ["Sound and light", "sangeet"],
    ["Décor", "wedding"],
    ["Transport", "hills"],
    ["Other", "haveli"],
  ])("draws %s until there is a picture", (category, scene) => {
    expect(vendorScene(category)).toBe(scene);
  });
});
