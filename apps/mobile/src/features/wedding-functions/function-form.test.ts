import type { WeddingFunction } from "@ampm/core";

import { weddingFixture } from "../weddings/weddings.test-utils";
import {
  checkFunction,
  draftFromFunction,
  functionBody,
  functionChanges,
  functionRefusals,
  kindsOf,
  roomFor,
  timeErrors,
  venueOptions,
  withKind,
  type FunctionDraft,
} from "./function-form";
import {
  BALLROOM_ID,
  functionFixture,
  HALDI,
  KINDS,
  LAWN_ID,
  OPTIONS,
  PHERAS,
  SANGEET,
} from "./wedding-functions.test-utils";

const wedding = weddingFixture();
const draftWith = (
  next: Partial<FunctionDraft>,
  fn: WeddingFunction | null = SANGEET,
): FunctionDraft => ({ ...draftFromFunction(fn), ...next });
const faults = (draft: FunctionDraft, on = wedding) =>
  Object.fromEntries(
    Object.entries(checkFunction(draft, on)).filter(([, message]) => message !== undefined),
  );

describe("what the form asks for", () => {
  it("needs a kind, a name and a day, and nothing else", () => {
    expect(faults(draftFromFunction(null))).toEqual({
      typeId: "Choose what kind of function it is",
      name: "Give it a name",
      day: "Choose its day",
    });
    expect(faults(draftFromFunction(PHERAS))).toEqual({});
  });

  it("keeps to the wedding's days once they are settled", () => {
    const after = draftWith({ day: "2027-02-15" });
    expect(faults(after)).toEqual({ day: "Choose a day of the wedding: 12 to 14 February 2027" });
    expect(faults(after, weddingFixture({ datesTentative: true }))).toEqual({});
    expect(faults(draftWith({ day: "13/2" }))).toEqual({
      day: "Enter a whole date, like 12 February 2027",
    });
  });

  it("takes an end past midnight, and says what is wrong with the two together", () => {
    expect(timeErrors("19:30", "01:00")).toEqual({ startTime: undefined, endTime: undefined });
    expect(timeErrors("", "22:00").endTime).toBe("Enter a start time too");
    expect(timeErrors("19:30", "19:00").endTime).toBe("The end must come after the start");
    expect(timeErrors("evening", "25:00")).toEqual({
      startTime: "Enter a time, such as 19:30",
      endTime: "Enter a time, such as 19:30",
    });
  });

  it("wants a whole number of guests", () => {
    for (const guests of ["lots", "2.5", "100001"])
      expect(faults(draftWith({ guests }))).toEqual({
        guests: "Enter a whole number, such as 250",
      });
  });
});

describe("a function's name", () => {
  it("is its kind's until it is given one of its own", () => {
    const empty = draftFromFunction(null);
    const sangeet = withKind(empty, KINDS.sangeet.id, OPTIONS.types);
    expect(sangeet.name).toBe("Sangeet");
    expect(withKind(sangeet, KINDS.haldi.id, OPTIONS.types).name).toBe("Haldi");
    expect(withKind(sangeet, KINDS.other.id, OPTIONS.types).name).toBe("");
    const named = { ...sangeet, name: "Sangeet by the lake" };
    expect(withKind(named, KINDS.haldi.id, OPTIONS.types).name).toBe("Sangeet by the lake");
  });
});

describe("what the form sends", () => {
  it("sends a new one whole, blanks as nothing", () => {
    const draft = draftWith(
      { typeId: KINDS.haldi.id, name: " Haldi ", day: "2027-02-12", venue: `outside:${LAWN_ID}` },
      null,
    );
    expect(functionBody(draft)).toEqual({
      functionTypeId: KINDS.haldi.id,
      name: "Haldi",
      functionDate: "2027-02-12",
      startTime: null,
      endTime: null,
      venueKind: "external_venue",
      hotelVenueId: null,
      externalVenueId: LAWN_ID,
      guestEstimate: null,
      theme: null,
      dressCode: null,
      logisticsNotes: null,
      internalNotes: null,
    });
  });

  it("sends only what an edit changed, and a venue whole", () => {
    expect(functionChanges(draftWith({}), SANGEET)).toEqual({});
    expect(functionChanges(draftWith({ endTime: "", guests: "250" }), SANGEET)).toEqual({
      endTime: null,
      guestEstimate: 250,
    });
    expect(functionChanges(draftWith({ venue: "none" }), SANGEET)).toEqual({
      venueKind: "tbd",
      hotelVenueId: null,
      externalVenueId: null,
    });
    const hall = draftWith({ venue: `hotel:${BALLROOM_ID}` }, HALDI);
    expect(functionChanges(hall, HALDI)).toEqual({
      venueKind: "hotel_venue",
      hotelVenueId: BALLROOM_ID,
      externalVenueId: null,
    });
  });
});

describe("where the server's refusals are shown", () => {
  it("puts each under its field, and none it has no field for", () => {
    expect(
      functionRefusals([
        { path: "functionDate", message: "Choose a day of the wedding" },
        { path: "hotelVenueId", message: "Choose a venue in one of this wedding's hotels" },
        { path: "", message: "Nothing to change" },
      ]),
    ).toEqual({
      day: "Choose a day of the wedding",
      venue: "Choose a venue in one of this wedding's hotels",
    });
  });
});

describe("what the form offers", () => {
  it("offers the hotels' venues, then those outside, each with what it holds", () => {
    expect(venueOptions(OPTIONS, null)).toEqual([
      { value: "none", label: "Not settled yet" },
      {
        value: `hotel:${BALLROOM_ID}`,
        label: "Darbar Hall",
        description: "Raj Niwas Palace. Holds 300",
      },
      { value: `outside:${LAWN_ID}`, label: "Ghat Side Lawn", description: undefined },
    ]);
  });

  it("keeps the function's own venue and kind though they are no longer offered", () => {
    const gone = functionFixture({
      type: { id: KINDS.brunch.id, key: "brunch", name: "Brunch" },
      venue: { id: "gone", name: "Rose Court", hotelName: "Amber Haveli", capacity: null },
    });
    const without = { ...OPTIONS, types: [KINDS.sangeet] };
    expect(venueOptions(without, gone)[1]).toEqual({
      value: "hotel:gone",
      label: "Rose Court",
      description: "Amber Haveli",
    });
    expect(kindsOf(without, gone).map(({ name }) => name)).toEqual(["Brunch", "Sangeet"]);
    expect(kindsOf(OPTIONS, SANGEET)).toHaveLength(OPTIONS.types.length);
  });

  it("says when the venue holds fewer than the guests expected", () => {
    const venue = `hotel:${BALLROOM_ID}`;
    expect(roomFor({ venue, guests: "" }, OPTIONS)).toBe("Darbar Hall: holds 300");
    expect(roomFor({ venue, guests: "350" }, OPTIONS)).toBe(
      "Darbar Hall: holds 300, fewer than the guests expected",
    );
    expect(roomFor({ venue: `outside:${LAWN_ID}`, guests: "350" }, OPTIONS)).toBeUndefined();
    expect(roomFor({ venue: "none", guests: "350" }, OPTIONS)).toBeUndefined();
  });
});
