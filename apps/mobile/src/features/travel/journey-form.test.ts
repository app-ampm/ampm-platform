import {
  checkJourney,
  draftFromJourney,
  fieldWords,
  journeyBody,
  journeyChanges,
  type JourneySource,
  type JourneyTarget,
} from "./journey-form";
import {
  ANIL,
  FIRST_DAY,
  GOING_HOME,
  homeFixture,
  ISHA,
  journeyFixture,
  RAO_FLIGHT,
  RAOS,
  SUNITA,
} from "./travel.test-utils";

const target = (overrides: Partial<JourneyTarget> = {}): JourneyTarget => ({
  household: RAOS,
  direction: "arrival",
  journey: null,
  ...overrides,
});
const EDIT: JourneySource = { target: target({ journey: RAO_FLIGHT }), home: homeFixture() };

describe("what the form opens on", () => {
  it("is for those who come and have not said how, on the wedding's first day", () => {
    const people = [
      ANIL,
      SUNITA,
      ISHA,
      { ...ISHA, guestId: "left", standing: "not_coming" as const },
    ];
    const draft = draftFromJourney({ target: target(), home: homeFixture({ people }) });
    expect(draft).toMatchObject({ guestIds: [ISHA.guestId], date: FIRST_DAY, mode: "flight" });
    expect(draft.number).toBe("");
  });

  it("goes home the way they came, the day after the last", () => {
    const draft = draftFromJourney({
      target: target({ direction: "departure" }),
      home: homeFixture({ journeys: [journeyFixture({ mode: "train", number: "12963" })] }),
    });
    expect(draft).toMatchObject({
      guestIds: [ANIL.guestId, SUNITA.guestId, ISHA.guestId],
      mode: "train",
      number: "",
      city: "Mumbai",
      station: "Udaipur",
      date: "2027-02-15",
      time: "",
    });
  });

  it("holds the journey to change, with its two ends the right way round", () => {
    expect(draftFromJourney(EDIT)).toMatchObject({
      guestIds: [ANIL.guestId, SUNITA.guestId],
      city: "Mumbai",
      station: "Udaipur",
      time: "10:40",
      needsPickup: true,
    });
    const home = {
      target: target({ direction: "departure", journey: GOING_HOME }),
      home: homeFixture(),
    };
    expect(draftFromJourney(home)).toMatchObject({ city: "Mumbai", station: "Udaipur" });
  });

  it("is empty until the household is read", () => {
    expect(draftFromJourney({ target: target(), home: undefined }).guestIds).toEqual([]);
    expect(draftFromJourney({ target: null, home: homeFixture() }).date).toBe("");
  });
});

describe("what it asks for", () => {
  const draft = draftFromJourney(EDIT);
  it("is somebody, a day, and a time that is one", () => {
    expect(checkJourney(draft)).toEqual({ guestIds: undefined, date: undefined, time: undefined });
    expect(checkJourney({ ...draft, guestIds: [], date: "", time: "7pm" })).toEqual({
      guestIds: "Tick who travels",
      date: "Choose the day",
      time: "Enter a time, such as 19:30, or leave it empty",
    });
    expect(checkJourney({ ...draft, time: " " }).time).toBeUndefined();
  });
});

describe("what it sends", () => {
  const draft = draftFromJourney(EDIT);
  it("is the whole of a new one, nothing for what was left empty", () => {
    const body = journeyBody({ ...draft, number: "  ", time: "", notes: " Two cars " }, target());
    expect(body).toEqual({
      householdId: RAOS.id,
      direction: "arrival",
      mode: "flight",
      number: null,
      from: "Mumbai",
      to: "Udaipur",
      date: FIRST_DAY,
      time: null,
      needsPickup: true,
      notes: "Two cars",
      guestIds: [ANIL.guestId, SUNITA.guestId],
    });
  });

  it("has neither number nor station for a drive", () => {
    const body = journeyBody({ ...draft, mode: "road" }, target({ direction: "departure" }));
    expect(body).toMatchObject({ mode: "road", number: null, from: null, to: "Mumbai" });
  });

  it("is only what changed in an old one", () => {
    expect(journeyChanges(draft, EDIT)).toEqual({});
    expect(journeyChanges({ ...draft, time: "11:15", guestIds: [ANIL.guestId] }, EDIT)).toEqual({
      time: "11:15",
      guestIds: [ANIL.guestId],
    });
    expect(journeyChanges({ ...draft, city: "" }, EDIT)).toEqual({ from: null });
  });
});

describe("what its fields are called", () => {
  it.each([
    ["arrival", "flight", "Airport they land at", "Lands at"],
    ["arrival", "train", "Station they arrive at", "Arrives at"],
    ["departure", "flight", "Airport they fly from", "Takes off at"],
    ["departure", "road", "Station they leave from", "Leaves at"],
  ] as const)("fits %s by %s", (direction, mode, station, time) => {
    expect(fieldWords(direction, mode)).toMatchObject({ station, time });
  });
});
