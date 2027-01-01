import { THE_WEEK_BEFORE } from "../wedding-readiness/readiness.test-utils";
import { cueBody, cueEdits, cueErrors, dayNote, draftFromCue, type CueDraft } from "./cue-form";
import {
  changeLine,
  crewWords,
  cueLook,
  leftBehind,
  openingFunction,
  sendWords,
  sheetNews,
  strangeDay,
  whoseCue,
  yourVersion,
} from "./run-of-show.format";
import {
  asSent,
  CARS,
  cueFixture,
  DINNER,
  DOORS,
  HALDI_SHEET,
  PHOTOS,
  sheetOf,
  VERSION_3,
} from "./run-of-show.test-utils";

const NOW = new Date(THE_WEEK_BEFORE);
const SHEET = sheetOf();
const { function: fn } = SHEET;

describe("the words of a run of show (D-407, D-408)", () => {
  it("say what is new since the crew's version, and what runs into what", () => {
    const { changes, overlaps, next, canSend } = sheetNews(SHEET);
    expect(changes.map(changeLine)).toEqual([
      "Doors open now 18:30, was 18:45",
      "The couple’s photos is new",
      "Last song is taken off",
    ]);
    // By a whole day: the clock alone would say "now 18:30, was 18:30".
    const [doors] = changes;
    expect(
      doors?.kind === "moved" && changeLine({ ...doors, was: "2027-02-12T13:00:00.000Z" }),
    ).toBe("Doors open is on another day");
    expect(overlaps.map(({ first, second }) => [first.id, second.id])).toEqual([
      [DINNER.id, PHOTOS.id],
    ]);
    expect([next, canSend]).toEqual([4, true]);
    expect(sendWords(SHEET)).toMatch(/^Three things are new since version 3\. Two moments overlap/);
  });

  it("have nothing to send where the crew has it all, or there is nothing yet", () => {
    const sent = { ...VERSION_3, cues: [DOORS, CARS].map((cue) => asSent(cue)) };
    expect(sheetNews(sheetOf({ cues: [DOORS, CARS], sent })).canSend).toBe(false);
    expect(sheetNews(HALDI_SHEET)).toMatchObject({ canSend: false, next: 1 });
    expect(sendWords(HALDI_SHEET)).toMatch(/^Everybody on the wedding/);
  });

  it("name the crew's version, to whoever writes the sheet and to the crew", () => {
    expect(crewWords(SHEET, NOW)).toBe("The crew has version 3, sent 5 February, 10:12.");
    expect(crewWords(HALDI_SHEET, NOW)).toBe("Nothing is sent to the crew yet.");
    expect(yourVersion(SHEET, NOW)).toBe("Version 3, sent 5 February, 10:12 by Priya Manager.");
    expect(yourVersion(HALDI_SHEET, NOW)).toMatch(/^Nothing is sent yet/);
  });

  it("put a moment on its own day whatever its seconds are", () => {
    const seconds = { ...DOORS, startsAt: "2027-02-13T13:00:42.120Z" };
    expect(leftBehind(sheetOf({ cues: [seconds] }))).toBeNull();
    expect(strangeDay(seconds, SHEET.function, NOW)).toBeNull();
  });

  it("say the day of a moment only where its time would be read wrongly", () => {
    expect(strangeDay(DOORS, fn, NOW)).toBeNull();
    expect(strangeDay(CARS, fn, NOW)).toBeNull();
    const moved = { ...fn, functionDate: "2027-02-14" };
    expect(strangeDay(DOORS, moved, NOW)).toBe("13 Feb");
    expect(whoseCue(CARS)).toBe("Gold Sound");
    expect(cueLook(DOORS)).toBeNull();
    expect(cueLook({ status: "skipped" })?.label).toBe("Skipped");
  });

  it("see the moments a function left behind when it changed its day", () => {
    expect(leftBehind(SHEET)).toBeNull();
    const moved = sheetOf({ function: { ...fn, functionDate: "2027-02-15" } });
    expect(leftBehind(moved)).toEqual({ day: "2027-02-13", minutes: 2 * 24 * 60 });
    // By one day, the small hours of the old night are on the new day already.
    const byOne = sheetOf({ function: { ...fn, functionDate: "2027-02-14" } });
    expect(leftBehind(byOne)).toEqual({ day: "2027-02-13", minutes: 24 * 60 });
    const back = sheetOf({ function: { ...fn, functionDate: "2027-02-12" } });
    expect(leftBehind(back)?.minutes).toBe(-24 * 60);
    const one = cueFixture({ startsAt: "2027-02-14T13:00:00.000Z" });
    expect(leftBehind(sheetOf({ cues: [one, DINNER] }))).toBeNull();
    const over = { ...moved, cues: [cueFixture({ status: "done" })] };
    expect(leftBehind(over)).toBeNull();
  });

  it("open on the function going on, the next to come, or the last", () => {
    const functions = [HALDI_SHEET, SHEET];
    const on = (iso: string, all = functions) => openingFunction(all, new Date(iso))?.function.name;
    expect(on(THE_WEEK_BEFORE)).toBe("Haldi");
    expect(on("2027-02-13T09:00:00.000Z")).toBe("Sangeet");
    // One o'clock at night, with the Sangeet still on.
    const live = [HALDI_SHEET, sheetOf({ isLive: true })];
    expect(on("2027-02-13T19:30:00.000Z", live)).toBe("Sangeet");
    expect(on("2027-03-01T09:00:00.000Z")).toBe("Sangeet");
    expect(openingFunction([], NOW)).toBeUndefined();
  });
});

describe("a moment's form (D-408)", () => {
  const opened = draftFromCue({ function: fn, cue: DINNER });
  const fresh = draftFromCue({ function: fn, cue: "new" });
  const filled: CueDraft = { ...fresh, title: " Cars ", from: "00:15", until: "01:00" };

  it("asks for clock times, and takes the small hours for the morning after", () => {
    expect(opened).toMatchObject({ from: "21:00", until: "21:45", ownerName: "Hotel kitchen" });
    expect(cueBody(fn, filled)).toEqual({
      title: "Cars",
      startsAt: "2027-02-13T18:45:00.000Z",
      endsAt: "2027-02-13T19:30:00.000Z",
      notes: null,
      caller: null,
      vendorOptionId: null,
    });
    expect(cueBody(fn, { ...filled, from: "23:45", until: "00:30" }).endsAt).toBe(
      "2027-02-13T19:00:00.000Z",
    );
    expect(dayNote(fn, "00:15")).toBe("This is on Sunday 14 February.");
    expect(dayNote(fn, "19:00")).toBeNull();
    expect(dayNote(fn, "")).toBeNull();
  });

  it("sends only what changed", () => {
    expect(cueEdits(fn, opened, opened)).toEqual({});
    expect(cueEdits(fn, { ...opened, notes: "Two counters" }, opened)).toEqual({
      notes: "Two counters",
    });
    expect(cueEdits(fn, { ...opened, owner: "nobody" }, opened)).toEqual({ caller: null });
  });

  it("wants to know what happens, when, and who somebody else is", () => {
    expect(cueErrors({ ...fresh, until: "9", owner: "else" })).toEqual({
      title: "Say what happens",
      from: "Enter a time, such as 19:30",
      until: "Enter a time, such as 19:30",
      ownerName: "Say who it is",
    });
  });
});
