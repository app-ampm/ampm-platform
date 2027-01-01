import { NO_FUNCTION } from "../wedding-day/place-choice";
import {
  ownShift,
  rosterLine,
  rosterNote,
  rosterRows,
  sendWords,
  shiftNews,
  shiftsAt,
  shiftSpoken,
  otherDay,
  nextFunction,
} from "./roster.format";
import {
  draftFromShift,
  isPastMidnight,
  personOptions,
  shiftBody,
  shiftEdits,
  shiftErrors,
} from "./roster-form";
import { clashIds, hoursInWords, rosterWarnings, warningOf } from "./roster-warnings";
import {
  DESK,
  EVENING,
  HALDI,
  KABIR,
  MORNING,
  NISHA,
  PRIYA,
  rosterFixture,
  SANGEET,
  shiftFixture,
} from "./roster.test-utils";

const FUNCTIONS = [HALDI, SANGEET];

describe("the words of a roster (D-410)", () => {
  it("counts its people and its days, and leaves out whoever is off", () => {
    expect(rosterLine([MORNING, DESK, EVENING])).toBe("Two people over one day");
    const sunday = shiftFixture({ startsAt: "2027-02-14T06:30:00.000Z" });
    expect(rosterLine([EVENING, sunday])).toBe("One person over two days");
    expect(rosterLine([{ ...EVENING, status: "cancelled" }])).toBeUndefined();
  });

  it("gives each person a line with what they are there for, and says who has left the wedding", () => {
    const cars = shiftFixture({ role: "transport" });
    const roster = rosterFixture({ shifts: [MORNING, DESK, cars], people: [KABIR] });
    expect(
      rosterRows(roster).map(({ person, roles, isGone }) => [person.name, roles, isGone]),
    ).toEqual([
      ["Priya Manager", "Function lead and cars", true],
      ["Kabir Hospitality", "Hospitality desk", false],
    ]);
  });

  it("has the shifts at a function by whose they are, and those at none apart", () => {
    const back = shiftFixture({ id: "back", startsAt: "2027-02-13T20:30:00.000Z" });
    const kabir = shiftFixture({ id: "kabir", person: KABIR });
    const roster = rosterFixture({ shifts: [DESK, EVENING, kabir, back] });
    expect(shiftsAt(roster, SANGEET).map(({ id }) => id)).toEqual([EVENING.id, "back", "kabir"]);
    expect(shiftsAt(roster, null)).toEqual([DESK]);
  });

  it("counts the shifts beside them, and says who hears of them (ARoster)", () => {
    expect(rosterNote(rosterFixture())).toEqual({
      title: "Three shifts, two people",
      text: "Each of them hears only what is new for them, once you send it. Our rule is 12 hours a day at most.",
    });
    expect(rosterNote(rosterFixture({ shifts: [EVENING] })).text).toMatch(/^Everybody has been/);
  });

  it("says what is new of a shift, and its day where that is not the function's", () => {
    expect(shiftNews(EVENING)).toBeNull();
    expect(shiftNews(DESK)).toBe("Not sent yet");
    const there = { onDutyAt: "2027-02-13T10:25:00.000Z" };
    expect(shiftNews({ ...EVENING, ...there, status: "on_duty" })).toBe("There since 15:55");
    const gone = { ...there, offDutyAt: "2027-02-13T19:40:00.000Z" };
    expect(shiftNews({ ...EVENING, ...gone, status: "off_duty" })).toBe("Went at 01:10");
    expect(otherDay(EVENING, SANGEET)).toBeNull();
    expect(otherDay(MORNING, HALDI)).toBe("Sat 13 Feb");
    // One in the morning is still the night of the Sangeet.
    expect(otherDay({ startsAt: "2027-02-13T19:30:00.000Z" }, SANGEET)).toBeNull();
  });

  it("says a shift in one breath", () => {
    expect(shiftSpoken(EVENING, FUNCTIONS)).toBe("Priya Manager, the Sangeet, 16:00 to 01:00");
    expect(shiftSpoken(DESK, FUNCTIONS)).toBe(
      "Kabir Hospitality, hospitality desk, 09:00 to 17:00. Not sent yet",
    );
    expect(shiftSpoken({ ...EVENING, status: "cancelled" }, FUNCTIONS)).toBe(
      "Priya Manager is off the Sangeet, and hasn’t heard so yet",
    );
  });

  it("names who hears something, each of them once", () => {
    expect(sendWords([EVENING])).toBeNull();
    expect(sendWords([DESK, DESK, EVENING])).toBe(
      "Kabir Hospitality hears of what is new for them. Nobody else is told anything.",
    );
    const many = ["a", "b", "c", "d", "e"].map((id) => ({ ...DESK, person: { id, name: id } }));
    expect(sendWords(many)).toMatch(/^Five people hear/);
  });

  it("starts a new shift at the function that is next, and at the last one when all are over", () => {
    const at = (day: string) => new Date(`${day}T06:30:00.000Z`);
    expect(nextFunction(FUNCTIONS, at("2027-02-06"))).toBe(HALDI);
    expect(nextFunction(FUNCTIONS, at("2027-02-13"))).toBe(SANGEET);
    expect(nextFunction(FUNCTIONS, at("2027-02-20"))).toBe(SANGEET);
    expect(nextFunction([], at("2027-02-20"))).toBeNull();
  });

  it("tells somebody their own shift by where it is, or by what they are there for", () => {
    expect(ownShift(EVENING, FUNCTIONS)).toEqual({
      title: "Sangeet",
      detail: "Saturday 13 February. Function lead. Lakeside Lawn",
      notes: undefined,
    });
    expect(ownShift(DESK, FUNCTIONS)).toEqual({
      title: "Hospitality desk",
      detail: "Saturday 13 February",
      notes: "Room keys",
    });
  });
});

describe("what a roster warns of (D-409, D-410)", () => {
  it("says how long a day is, and who could take the shorter shift", () => {
    const [warning, ...others] = rosterWarnings(rosterFixture());
    expect(others).toEqual([]);
    expect(warning).toMatchObject({
      title: "Priya works 18 hours",
      text: "From 07:00 to 01:00 on Saturday 13 February, with a break of 2 hours. Our rule is 12.",
      // Kabir is at the desk then.
      relief: { shift: MORNING, person: NISHA },
    });
  });

  it("offers nobody who is busy then, here or at another wedding", () => {
    const { startsAt, endsAt } = MORNING;
    const elsewhere = [{ userId: NISHA.id, startsAt, endsAt }];
    const [warning] = rosterWarnings(rosterFixture({ elsewhere }));
    expect(warning?.relief).toBeNull();
  });

  it("says who is in two places, with another wedding unnamed, before any long day", () => {
    const early = { ...EVENING, startsAt: "2027-02-13T07:30:00.000Z" };
    const shifts = [MORNING, early];
    const [clash, long] = rosterWarnings(rosterFixture({ shifts }));
    expect(clash).toMatchObject({
      title: "Priya is in two places",
      text: "On Saturday 13 February: the Haldi until 14:00, and the Sangeet from 13:00.",
    });
    expect([...clashIds(rosterFixture({ shifts }))]).toEqual([MORNING.id, early.id]);
    expect(long?.key).toMatch(/^long-/);
    const elsewhere = [
      { userId: PRIYA.id, startsAt: EVENING.endsAt, endsAt: "2027-02-13T20:30:00.000Z" },
    ];
    const there = [{ ...elsewhere[0]!, startsAt: "2027-02-13T18:30:00.000Z" }];
    const [other] = rosterWarnings(rosterFixture({ shifts: [EVENING], elsewhere: there }));
    expect(other?.text).toBe(
      "On Saturday 13 February: the Sangeet until 01:00, and another wedding from 00:00.",
    );
    expect(other?.shifts).toEqual([EVENING]);
  });

  it("tells two shifts at one function apart by what they are for", () => {
    const cars = shiftFixture({
      id: "cars",
      role: "transport",
      startsAt: "2027-02-13T14:30:00.000Z",
    });
    const [clash] = rosterWarnings(rosterFixture({ shifts: [EVENING, cars] }));
    expect(clash?.text).toBe(
      "On Saturday 13 February: function lead until 01:00, and cars from 20:00.",
    );
  });

  it("looks at a shift while it is typed, in place of the one it changes", () => {
    const roster = rosterFixture({ shifts: [EVENING] });
    expect(warningOf(roster, { ...EVENING, notes: "x" })).toBeNull();
    const typed = { ...MORNING, id: "typed", endsAt: "2027-02-13T11:30:00.000Z" };
    expect(warningOf(roster, typed)?.title).toMatch(/two places/);
  });

  it("writes hours and minutes", () => {
    expect([60, 90, 45, 1080].map(hoursInWords)).toEqual([
      "1 hour",
      "1 hour 30 minutes",
      "45 minutes",
      "18 hours",
    ]);
  });
});

describe("the form for a shift (D-410)", () => {
  const draft = draftFromShift({ shift: "new", function: SANGEET });

  it("starts from the function's day, and wants who and from when to when", () => {
    expect(draft).toMatchObject({ place: SANGEET.id, day: "2027-02-13", userId: "" });
    expect(shiftErrors(draft)).toEqual({
      userId: "Choose who it is",
      day: undefined,
      from: "Enter a time, such as 16:00",
      until: "Enter a time, such as 16:00",
    });
    const same = { ...draft, userId: NISHA.id, from: "16:00", until: "16:00" };
    expect(shiftErrors(same).until).toBe("It ends when it starts");
  });

  it("ends the morning after when it ends by an earlier clock", () => {
    const typed = { ...draft, userId: NISHA.id, from: "16:00", until: "01:00" };
    expect(isPastMidnight(typed)).toBe(true);
    expect(shiftBody(typed)).toMatchObject({
      startsAt: "2027-02-13T10:30:00.000Z",
      endsAt: "2027-02-13T19:30:00.000Z",
      functionId: SANGEET.id,
      notes: null,
    });
  });

  it("sends only what an edit changed", () => {
    const opened = draftFromShift({ shift: DESK });
    expect(opened).toMatchObject({ place: NO_FUNCTION, from: "09:00", until: "17:00" });
    expect(shiftEdits(opened, opened)).toEqual({});
    expect(shiftEdits({ ...opened, userId: NISHA.id, notes: "" }, opened)).toEqual({
      userId: NISHA.id,
      notes: null,
    });
  });

  it("keeps somebody who has left the wedding among the choices of their own shift", () => {
    expect(personOptions([KABIR], EVENING).at(-1)).toMatchObject({
      value: PRIYA.id,
      description: "Isn’t on the wedding any more",
    });
    expect(personOptions([PRIYA], EVENING)).toHaveLength(1);
  });
});
