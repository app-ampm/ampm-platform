import {
  askedFor,
  checkFacts,
  checkMarkers,
  countWords,
  dueMoment,
  exceptionLine,
  functionWhen,
  gateWords,
  readyWords,
} from "./readiness.format";
import {
  checkFixture,
  exceptionFixture,
  FLOWERS,
  haldi,
  HEADCOUNT,
  PERMIT,
  sangeet,
  SOUND,
  THE_WEEK_BEFORE,
} from "./readiness.test-utils";

const NOW = new Date(THE_WEEK_BEFORE);
const AFTER = new Date("2027-02-13T12:30:00.000Z");
const ALL = [SOUND, PERMIT, FLOWERS, HEADCOUNT];

describe("the words of a function's checks (D-401, D-402)", () => {
  it("say whose a check is and by when, on India's clock", () => {
    expect(dueMoment("2027-02-13T12:00:00.000Z", NOW)).toBe("13 Feb, 17:30");
    expect(checkFacts(SOUND, NOW)).toBe("Priya Manager, by 13 Feb, 17:30");
    expect(checkFacts(SOUND, AFTER)).toBe("Priya Manager, was due 13 Feb, 17:30");
    expect(checkFacts(FLOWERS, NOW)).toBe("Nobody yet");
    expect(checkFacts(HEADCOUNT, NOW)).toBe("Done 5 Feb, 14:00 by Kabir Hospitality");
    const byTest = { ...HEADCOUNT, doneBy: null, doneWith: "Generator" };
    expect(checkFacts(byTest, NOW)).toBe("Done 5 Feb, 14:00, with the test of Generator");
    expect(checkFacts({ ...FLOWERS, status: "not_applicable" }, NOW)).toBe("Left out");
  });

  it("count the required ones, and name what holds the function up", () => {
    const entry = sangeet(ALL);
    expect(countWords(entry, NOW)).toBe("1 of 3 ready");
    expect(gateWords(entry, NOW)).toBe(
      "Sound check and Fire permit are still open, so it can’t go live yet.",
    );
    expect(gateWords(sangeet([SOUND]), NOW)).toBe(
      "Sound check is still open, so it can’t go live yet.",
    );
    const three = [SOUND, PERMIT, checkFixture({ id: "x", title: "Stage lit" })];
    expect(gateWords(sangeet(three), NOW)).toBe(
      "Three checks are still open, so it can’t go live yet.",
    );
    expect(gateWords(sangeet([HEADCOUNT, FLOWERS]), NOW)).toBe("Nothing keeps it from going live.");
    const wentLiveAt = "2027-02-13T14:02:00.000Z";
    const begun = { ...entry.function, wentLiveAt };
    expect(gateWords({ ...entry, function: begun, readiness: "live" }, NOW)).toBe(
      "It has been going on since 13 Feb, 19:32.",
    );
    const over = { ...begun, endedAt: "2027-02-13T18:20:00.000Z" };
    expect(gateWords({ ...entry, function: over, readiness: "completed" }, NOW)).toBe(
      "It ended 13 Feb, 23:50.",
    );
  });

  it("take an exception for a met check while it stands, and not a minute longer", () => {
    const exception = exceptionFixture({ status: "allowed", answeredBy: "Asha Admin" });
    const allowed = { ...PERMIT, exception };
    expect(countWords(sangeet([allowed, HEADCOUNT]), NOW)).toBe("2 of 2 ready");
    expect(exceptionLine(exception, NOW)).toBe("Asha Admin lets it wait until 13 Feb, 21:30");
    const ended = new Date("2027-02-13T16:00:00.000Z");
    expect(countWords(sangeet([allowed, HEADCOUNT]), ended)).toBe("1 of 2 ready");
    expect(exceptionLine(exception, ended)).toBe("The exception ended 13 Feb, 21:30");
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
