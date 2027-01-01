import {
  askedFor,
  checkFacts,
  checkMarkers,
  countWords,
  dueMoment,
  exceptionLine,
  firstShown,
  functionWhen,
  gateNote,
  readyWords,
  sortedChecks,
} from "./readiness.format";
import {
  checkFixture,
  exceptionFixture,
  FLOWERS,
  haldi,
  HALDI_ID,
  HEADCOUNT,
  PERMIT,
  sangeet,
  SANGEET_ID,
  SOUND,
  THE_WEEK_BEFORE,
} from "./readiness.test-utils";

const NOW = new Date(THE_WEEK_BEFORE);
const AFTER = new Date("2027-02-13T12:30:00.000Z");
const ALL = [SOUND, PERMIT, FLOWERS, HEADCOUNT];

describe("the words of a function's checks (D-401, D-402)", () => {
  it("say whose a check is and by when, on India's clock", () => {
    expect(dueMoment("2027-02-13T12:00:00.000Z", NOW)).toBe("13 Feb, 17:30");
    expect(checkFacts(SOUND, NOW)).toBe("Priya Manager, by 13 February, 17:30");
    expect(checkFacts(SOUND, AFTER)).toBe("Priya Manager, was due 13 February, 17:30");
    expect(checkFacts(SOUND, NOW, SOUND.owner?.userId ?? "")).toBe("You, by 13 February, 17:30");
    expect(checkFacts(FLOWERS, NOW)).toBe("Nobody yet");
    expect(checkFacts(HEADCOUNT, NOW)).toBe("Done 5 February, 14:00 by Kabir Hospitality");
    const byTest = { ...HEADCOUNT, doneBy: null, doneWith: "Generator" };
    expect(checkFacts(byTest, NOW)).toBe("Done 5 February, 14:00, with the test of Generator");
    expect(checkFacts({ ...FLOWERS, status: "not_applicable" }, NOW)).toBe("Left out");
  });

  it("count the required ones, and name what holds the function up", () => {
    const entry = sangeet(ALL);
    expect(countWords(entry, NOW)).toBe("1 of 3 ready");
    const textOf = (of: typeof entry) => gateNote(of, NOW).text;
    expect(gateNote(entry, NOW)).toEqual({
      icon: "alert-circle",
      title: "The Sangeet can’t go live yet",
      text: "Sound check and Fire permit have to be done, or excused, first. Then “Go live” opens.",
    });
    expect(textOf(sangeet([SOUND]))).toMatch(/^Sound check has to be done, or excused, first\./);
    const three = [SOUND, PERMIT, checkFixture({ id: "x", title: "Stage lit" })];
    expect(textOf(sangeet(three))).toMatch(/^Three checks have to be done, or excused, first\./);
    expect(gateNote(sangeet([HEADCOUNT, FLOWERS]), NOW).title).toBe("The Sangeet can go live");
    const wentLiveAt = "2027-02-13T14:02:00.000Z";
    const begun = { ...entry.function, wentLiveAt };
    const live = gateNote({ ...entry, function: begun, readiness: "live" }, NOW);
    expect([live.title, live.text]).toEqual([
      "The Sangeet is going on",
      "It began on 13 February, 19:32.",
    ]);
    const over = { ...begun, endedAt: "2027-02-13T18:20:00.000Z" };
    expect(textOf({ ...entry, function: over, readiness: "completed" })).toBe(
      "It ended on 13 February, 23:50.",
    );
  });

  it("sort them by what they mean for the function", () => {
    const allowed = { ...PERMIT, exception: exceptionFixture({ status: "allowed" }) };
    expect(sortedChecks([...ALL, allowed], NOW)).toEqual({
      stops: [SOUND, PERMIT],
      canWait: [FLOWERS, allowed],
      settled: [HEADCOUNT],
    });
  });

  it("open on the function that needs somebody first", () => {
    const held = sangeet(ALL);
    const live = { ...haldi([HEADCOUNT]), readiness: "live" } as const;
    expect(firstShown([haldi(null), held], NOW)).toBe(SANGEET_ID);
    expect(firstShown([live, held], NOW)).toBe(SANGEET_ID);
    expect(firstShown([live, sangeet(null)], NOW)).toBe(HALDI_ID);
    expect(firstShown([haldi(null), sangeet(null)], NOW)).toBe(HALDI_ID);
    // Ready on its own evening, it is the one to go live now.
    const ready = { ...sangeet([HEADCOUNT]), readiness: "ready" } as const;
    expect(firstShown([{ ...held, function: haldi(null).function }, ready], AFTER)).toBe(
      SANGEET_ID,
    );
    expect(firstShown([], NOW)).toBeUndefined();
  });

  it("take an exception for a met check while it stands, and not a minute longer", () => {
    const exception = exceptionFixture({ status: "allowed", answeredBy: "Asha Admin" });
    const allowed = { ...PERMIT, exception };
    expect(countWords(sangeet([allowed, HEADCOUNT]), NOW)).toBe("2 of 2 ready");
    expect(exceptionLine(exception, NOW)).toBe("Asha Admin lets it wait until 13 February, 21:30");
    const ended = new Date("2027-02-13T16:00:00.000Z");
    expect(countWords(sangeet([allowed, HEADCOUNT]), ended)).toBe("1 of 2 ready");
    expect(exceptionLine(exception, ended)).toBe("The exception ended on 13 February, 21:30");
    expect(exceptionLine(exceptionFixture(), NOW)).toBe("Waiting for a Super Admin’s answer");
    const refused = exceptionFixture({ status: "refused", answer: "Get the officer today" });
    expect(exceptionLine(refused, NOW)).toBe("A Super Admin said no: Get the officer today");
    expect(exceptionLine(null, NOW)).toBeNull();
  });

  it("mark only what is out of the ordinary", () => {
    const labels = (check: typeof SOUND, now: Date) =>
      checkMarkers(check, now).map(({ label }) => label);
    expect(labels(SOUND, NOW)).toEqual([]);
    expect(labels(PERMIT, AFTER)).toEqual(["Stuck", "Late"]);
    expect(labels(SOUND, new Date("2027-02-13T03:00:00.000Z"))).toEqual(["Due today"]);
    expect(labels(FLOWERS, AFTER)).toEqual(["Not a must"]);
    const allowed = { ...SOUND, exception: exceptionFixture({ status: "allowed" }) };
    expect(labels(allowed, NOW)).toEqual(["Allowed to wait"]);
  });

  it("say over all of them how many are ready", () => {
    const ready = { ...sangeet([HEADCOUNT]), readiness: "ready" } as const;
    expect(readyWords([haldi(null), sangeet(null)])).toBeUndefined();
    expect(readyWords([haldi(null), sangeet(ALL)])).toBe("None of two functions ready yet");
    expect(readyWords([haldi(null), ready])).toBe("One of two functions ready");
    expect(readyWords([ready, ready])).toBe("All are ready");
    expect(readyWords([ready])).toBe("It is ready");
  });

  it("find what waits for an answer, and when a function is", () => {
    const asked = { ...PERMIT, exception: exceptionFixture() };
    expect(askedFor([haldi(null), sangeet([SOUND, asked])])).toEqual([
      { function: sangeet(null).function, check: asked },
    ]);
    expect(functionWhen(sangeet(null))).toBe("Saturday 13 February, 19:30");
    expect(functionWhen(haldi(null))).toBe("Friday 12 February");
  });
});
