import { foodRows, journeys, whereLines } from "./hotel-practical.format";
import { NO_ACCESS, NO_FOOD } from "./hotels.test-utils";

const ACCESS = {
  ...NO_ACCESS,
  locality: "Synthetic Ghat",
  city: "Udaipur",
  state: "Rajasthan",
  postalCode: "313001",
  airportName: "Synthetic Airport",
  airportDistanceKm: 22.5,
  airportDriveMinutes: 40,
  railwayStationName: "Synthetic Junction",
  cityCentreDriveMinutes: 10,
};

describe("getting there", () => {
  it("gives a distance, or the drive alone, only for the ways the hotel gave", () => {
    expect(journeys(ACCESS)).toEqual([
      { key: "centre", figure: "10 min", place: "City centre", detail: "by car" },
      { key: "airport", figure: "22.5 km", place: "Synthetic Airport", detail: "40 minutes" },
    ]);
    expect(journeys({ ...NO_ACCESS, railwayDistanceKm: 3 })).toEqual([
      { key: "railway", figure: "3 km", place: "Railway station", detail: null },
    ]);
    expect(journeys(NO_ACCESS)).toEqual([]);
  });

  it("says where it is, by its address or its part of town, and names a station without a distance", () => {
    expect(whereLines("Lake Road, Udaipur", ACCESS)).toEqual([
      "Lake Road, Udaipur",
      "Synthetic Junction",
    ]);
    expect(whereLines(null, { ...ACCESS, accessNotes: "Coaches stop at the gate." })).toEqual([
      "Synthetic Ghat, Udaipur, Rajasthan 313001",
      "Synthetic Junction",
      "Coaches stop at the gate.",
    ]);
    expect(whereLines(null, NO_ACCESS)).toEqual([]);
  });
});

describe("the food", () => {
  it("answers what the hotel answered, a no as well as a yes", () => {
    const food = {
      cuisines: ["Indian", "Italian"],
      isPureVegetarian: false,
      hasSeparateVegKitchen: true,
      servesAlcohol: false,
    };
    expect(foodRows(food).map(({ label, value }) => [label, value])).toEqual([
      ["Separate veg kitchen", "Yes"],
      ["Pure vegetarian", "No"],
      ["Alcohol", "Not served"],
      ["Cuisines", "Indian, Italian"],
    ]);
  });

  it("never reads an unanswered question as no", () => {
    expect(foodRows(NO_FOOD)).toEqual([]);
    expect(foodRows({ ...NO_FOOD, cuisines: [] })).toEqual([]);
  });
});
