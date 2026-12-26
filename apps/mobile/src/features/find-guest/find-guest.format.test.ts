import type { HouseholdRooms } from "@ampm/core";

import { householdFixture, lataListed, rohanListed } from "../guests/guests.test-utils";
import { FULL, roomFixture } from "../rooming/rooming.test-utils";
import { GOING_HOME, journeyFixture, TRAIN } from "../travel/travel.test-utils";
import { eatsWords, foundSummary, homeStanding, toMarkHere, whomToRing } from "./find-guest.format";
import { foundHomes } from "./found-homes";

const meera = { ...rohanListed, id: "018f0000-0000-7000-8000-000000000012", firstName: "Meera" };
const stay = (rooms: Parameters<typeof homeStanding>[1]) => homeStanding(householdFixture(), rooms);
const asked: Omit<HouseholdRooms, "rooms"> = { hotels: [], needsRoom: "yes", wishes: null };

describe("what a search found (TW-50, D-391)", () => {
  it("has each household once, with whom of it the words found", () => {
    const homes = foundHomes([rohanListed, lataListed, meera]);
    expect(homes.map(({ household, names }) => [household.name, names])).toEqual([
      ["Kapoor", ["Rohan Kapoor", "Meera Kapoor"]],
      ["Iyer", ["Lata Iyer"]],
    ]);
    expect(homes.map(foundSummary)).toEqual([
      "Kapoor. Groom’s side, 3 people. Rohan Kapoor, Meera Kapoor",
      "Iyer. Bride’s side, 1 person. Lata Iyer",
    ]);
  });

  it("says where they sleep under the name, and how many they are while they have no room", () => {
    const second = roomFixture({ number: "214" });
    expect(stay({ ...asked, rooms: [{ ...FULL, number: "213" }, second] })).toBe(
      "Rooms 213 and 214, groom’s side",
    );
    expect(stay({ ...asked, rooms: [] })).toBe("Groom’s side, Family, 3 people");
    expect(stay(undefined)).toBe("Groom’s side, Family, 3 people");
  });

  it("says what each eats, or that nobody asked", () => {
    expect(householdFixture().guests.map(eatsWords)).toEqual(["Veg", "Food not asked", "Child, 8"]);
  });

  it("rings the main contact, else another adult who has a number, and never a child", () => {
    const [rohan, wife, ved] = householdFixture().guests;
    if (!rohan || !wife || !ved) throw new Error("three people");
    const phone = "+911234567082";
    expect(whomToRing([wife, rohan])).toEqual({ name: "Rohan Kapoor", phone: rohan.phone });
    const silent = { ...rohan, phone: null };
    expect(whomToRing([silent, { ...wife, whatsappNumber: phone }])).toEqual({
      name: "Meera Kapoor",
      phone,
    });
    expect(whomToRing([silent, wife, { ...ved, phone }])).toBeNull();
  });

  it("offers to say they are here from their day on, until somebody said so", () => {
    const day = new Date("2027-02-12T06:00:00+05:30");
    const flight = journeyFixture();
    const here = journeyFixture({ arrivedAt: "2027-02-12T05:22:00.000Z" });
    const tomorrow = journeyFixture({ date: "2027-02-13" });
    expect(toMarkHere([flight, here, tomorrow, TRAIN, GOING_HOME], day)).toEqual(
      [flight, TRAIN].filter(({ date }) => date <= "2027-02-12"),
    );
    expect(toMarkHere([flight], new Date("2027-02-11T23:59:00+05:30"))).toEqual([]);
  });
});
