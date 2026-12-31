import type { CheckInHome } from "@ampm/core";

import { haldi, sangeet } from "../wedding-readiness/readiness.test-utils";
import {
  functionAtDoor,
  homeInWords,
  homePressWords,
  homesNamed,
  homesOn,
  insideShare,
  insideWords,
  justCame,
  notYetWords,
  openingDoor,
  othersWords,
  peopleLine,
  replyNote,
  standingLine,
  togetherAt,
  toComeCount,
} from "./check-ins.format";
import { doorOf, KAPOORS, LATA, MEERA, RAOS, ROHAN_IN, SAVITRI } from "./check-ins.test-utils";

const THE_DAY = new Date("2027-02-13T10:00:00.000Z");
const THE_WEEK_BEFORE = new Date("2027-02-06T10:00:00.000Z");
const BEGUN = "2027-02-12T06:00:00.000Z";
const Haldi = { function: haldi(null).function, expected: [], inside: [] };
const Sangeet = { function: sangeet(null).function, expected: [], inside: [] };
const names = (homes: readonly CheckInHome[]) => homes.map(({ name }) => name);

describe("whose guests come now (D-422)", () => {
  it("is the function of today, or the one that goes on, and none on another day", () => {
    expect(functionAtDoor([Haldi, Sangeet], THE_DAY)).toBe(Sangeet);
    const stillOn = { ...Haldi, function: { ...Haldi.function, wentLiveAt: BEGUN } };
    expect(functionAtDoor([stillOn, Sangeet], THE_DAY)).toBe(stillOn);
    expect(functionAtDoor([Haldi, Sangeet], THE_WEEK_BEFORE)).toBeUndefined();
    const over = { ...Sangeet.function, wentLiveAt: BEGUN, endedAt: BEGUN };
    expect(functionAtDoor([{ ...Sangeet, function: over }], THE_DAY)).toBeUndefined();
  });

  it("opens on the next one before the wedding, and on the last after it", () => {
    expect(openingDoor([Haldi, Sangeet], THE_WEEK_BEFORE)).toBe(Haldi);
    expect(openingDoor([Haldi, Sangeet], new Date("2027-03-01T06:00:00.000Z"))).toBe(Sangeet);
    expect(openingDoor([], THE_DAY)).toBeUndefined();
  });

  it("says when guests can be checked in, until they can", () => {
    expect(notYetWords(Sangeet.function, THE_WEEK_BEFORE)).toBe(
      "Guests are checked in from the day itself on, 13 February 2027",
    );
    expect(notYetWords(Sangeet.function, THE_DAY)).toBeNull();
  });
});

describe("how full it is", () => {
  it("counts those who said yes, and names the others beside them", () => {
    const door = doorOf({ inside: [ROHAN_IN, { ...ROHAN_IN, guestId: SAVITRI }] });
    expect(insideWords(door)).toBe("1 of 2 is in");
    expect(insideShare(door)).toBe(0.5);
    expect(othersWords(door)).toBe("One came who hadn’t said yes");
    const more = { ...door, inside: [...door.inside, { ...ROHAN_IN, guestId: LATA }] };
    expect(othersWords(more)).toBe("Two came who hadn’t said yes");
  });

  it("makes no share of nobody", () => {
    expect([insideWords(Haldi), insideShare(Haldi), othersWords(Haldi)]).toEqual([
      ...["Nobody has said yes yet", 0, null],
    ]);
  });
});

describe("the households at the door", () => {
  const homes = [KAPOORS, RAOS];

  it("are those still to come, those who are in, or all of them", () => {
    const one = doorOf({ inside: [ROHAN_IN] });
    expect(names(homesOn("to-come", homes, one))).toEqual(["Kapoor family"]);
    expect(names(homesOn("in", homes, one))).toEqual(["Kapoor family"]);
    expect(names(homesOn("everyone", homes, one))).toHaveLength(2);
    const all = doorOf({ inside: [ROHAN_IN, { ...ROHAN_IN, guestId: MEERA }] });
    expect(homesOn("to-come", homes, all)).toEqual([]);
  });

  it("are found by any part of a name, with or without its accents", () => {
    expect(names(homesNamed(homes, "lata"))).toEqual(["Rao family"]);
    expect(names(homesNamed(homes, " KAP  meer"))).toEqual(["Kapoor family"]);
    expect(homesNamed(homes, "lata kapoor")).toEqual([]);
  });

  it("go in together without whoever is in, can’t come or was never asked", () => {
    const { guests } = KAPOORS;
    expect(togetherAt(guests, doorOf()).map(({ firstName }) => firstName)).toEqual([
      ...["Rohan", "Meera"],
    ]);
    expect(togetherAt(guests, doorOf({ inside: [ROHAN_IN] }))).toHaveLength(1);
    expect(togetherAt(RAOS.guests, doorOf())).toEqual([]);
  });

  it("say of each who hasn’t said yes how that stands", () => {
    const functionId = doorOf().function.id;
    const [rohan, , savitri] = KAPOORS.guests;
    const [lata] = RAOS.guests;
    expect([rohan, savitri, lata].map((guest) => guest && replyNote(guest, functionId))).toEqual([
      ...[null, "Said they can’t come", "Not invited to this one"],
    ]);
  });
});

describe("a household in one row (ADoorCheck)", () => {
  const functionId = doorOf().function.id;
  const [rohan, meera, savitri] = KAPOORS.guests;
  const eats = (dietaryPreference: "jain" | null) =>
    [rohan, meera, savitri].map((guest) => ({
      ...(guest ?? RAOS.guests[0]!),
      ...(guest === savitri ? { dietaryPreference } : {}),
    }));

  it("names who is in it and what they eat, once when it is the same for all", () => {
    expect(peopleLine(KAPOORS.guests)).toBe("Rohan, Meera and Savitri. All veg");
    expect(peopleLine(eats("jain"))).toBe("Rohan, Meera and Savitri. Two veg, one jain");
    expect(peopleLine(eats(null))).toBe("Rohan, Meera and Savitri. Two veg");
    expect(peopleLine(RAOS.guests)).toBe("Látá. Veg");
  });

  it("says who didn’t say yes, and how many of them are in", () => {
    expect(standingLine(KAPOORS, functionId)).toBe("Savitri: said they can’t come");
    expect(standingLine(RAOS, functionId)).toBe("Not invited to this one");
    expect(homeInWords(KAPOORS, doorOf())).toBeNull();
    expect(homeInWords(KAPOORS, doorOf({ inside: [ROHAN_IN] }))).toBe("1 of 3 in");
    const all = [rohan, meera, savitri].map((guest) => ({ ...ROHAN_IN, guestId: guest!.id }));
    expect(homeInWords(KAPOORS, doorOf({ inside: all }))).toBe("All 3 in");
  });

  it("has one press for whoever of it is left, by name when that is one", () => {
    const { guests } = KAPOORS;
    expect(homePressWords(guests, false)).toBe("Check in all 3");
    expect(homePressWords(guests.slice(1, 2), false)).toBe("Check in Meera");
    expect(homePressWords(RAOS.guests, true)).toBe("Check in");
  });

  it("counts who is still to come, and has who came last first", () => {
    const later = { ...ROHAN_IN, guestId: LATA, at: "2027-02-13T13:50:00.000Z" };
    const door = doorOf({ inside: [ROHAN_IN, later] });
    expect(toComeCount(door)).toBe(1);
    const came = justCame([KAPOORS, RAOS], door, 3);
    expect(came.map(({ guest }) => guest.firstName)).toEqual(["Látá", "Rohan"]);
    expect(justCame([KAPOORS, RAOS], door, 1)).toHaveLength(1);
  });
});
