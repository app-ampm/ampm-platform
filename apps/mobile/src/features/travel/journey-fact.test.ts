import { journeyFact } from "./journey-fact";
import { journeyFixture, RAO_FLIGHT, TRAIN } from "./travel.test-utils";

describe("a journey as a fact (TW-51, TW-50, D-391)", () => {
  it("says which way, on what and when", () => {
    expect(journeyFact(RAO_FLIGHT, undefined)).toMatchObject({
      label: "Coming, 6E 2131 from Mumbai",
      value: "Friday 12 February, 10:40",
    });
    const road = journeyFixture({ mode: "road", number: null, from: "Jaipur" });
    expect(journeyFact(road, undefined).label).toBe("Coming, by road from Jaipur");
    expect(journeyFact(TRAIN, undefined).label).toMatch(/^Coming, train \d+ from /);
  });

  it("says since when they are here, on the wedding's clock", () => {
    const here = journeyFixture({ arrivedAt: "2027-02-12T05:22:00.000Z" });
    expect(journeyFact(here, undefined).detail).toMatch(/^Here since 10:52\. /);
  });
});
