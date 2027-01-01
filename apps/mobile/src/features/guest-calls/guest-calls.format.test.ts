import type { HomeCallReason } from "@ampm/core";

import { householdFixture } from "../guests/guests.test-utils";
import {
  callFigures,
  callLines,
  callsTitle,
  comingChoices,
  homeLine,
  keptWords,
  reasonWords,
  rowEnd,
  triesWords,
  whomToRing,
} from "./guest-calls.format";
import { callFixture, FIGURES, homeFixture } from "./guest-calls.test-utils";

const NOW = new Date("2026-11-07T06:30:00.000Z");
const because = (reason: HomeCallReason, extra = {}) =>
  reasonWords(homeFixture({ reason, from: "2026-11-05", ...extra }), NOW);

describe("whom to call, in words (D-375)", () => {
  it("counts them over the page", () => {
    expect(callsTitle(undefined)).toBe("Homes to call");
    expect(callsTitle({ now: 0, mine: 0, later: 3 })).toBe("Nobody to call");
    expect(callsTitle({ now: 1, mine: 0, later: 0 })).toBe("1 home to call");
    expect(callsTitle({ now: 23, mine: 2, later: 0 })).toBe("23 homes to call");
  });

  it("says who they are and why", () => {
    expect(homeLine(homeFixture(), NOW)).toBe("3 people, groom’s side. No answer since 3 November");
    expect(because("quiet", { openedAt: "2026-11-04T06:30:00.000Z" })).toBe(
      "Opened their link on 4 November, no answer",
    );
    expect(because("quiet", { askedAt: null })).toBe("No answer yet");
    expect(because("asked_back")).toBe("Asked us to call on 5 November");
    expect(because("asked_back", { from: "2026-11-07" })).toBe("Asked us to call today");
    const others: HomeCallReason[] = [
      "no_answer",
      "wrong_number",
      "not_arrived",
      "new_function",
      "last_day",
      "maybe",
      "still_open",
    ];
    expect(new Set(others.map((reason) => because(reason))).size).toBe(others.length);
  });

  it("says how often they were called, and what their place on the list means", () => {
    expect([0, 1, 2, 3].map(triesWords)).toEqual([
      "Not called",
      "Called once",
      "Called twice",
      "Called 3 times",
    ]);
    const now = { show: "now", isFirst: false } as const;
    expect(rowEnd(homeFixture(), { ...now, isFirst: true }, NOW)?.label).toBe("Next");
    expect(rowEnd(homeFixture(), now, NOW)).toBeNull();
    expect(rowEnd(homeFixture({ reason: "asked_back" }), now, NOW)?.label).toBe("Today");
    expect(rowEnd(homeFixture({ reason: "wrong_number" }), now, NOW)?.tone).toBe("danger");
    const later = homeFixture({ from: "2026-11-14", reason: "wrong_number" });
    expect(rowEnd(later, { show: "later", isFirst: true }, NOW)?.label).toBe("14 November");
  });

  it("asks whether they come in words that fit how many wait", () => {
    const titles = (people: number, functions: number) =>
      comingChoices(people, functions).map(({ title }) => title);
    expect(titles(2, 4)).toEqual(["Yes, both, to everything", "Some of them", "No, nobody"]);
    expect(titles(5, 1)[0]).toBe("Yes, all 5");
    expect(titles(1, 2)).toEqual(["Yes, to everything", "In part", "No"]);
  });

  it("asks for the first adult with a number, or the main contact", () => {
    const { guests } = householdFixture();
    expect(whomToRing({ guests })).toEqual({ name: "Rohan Kapoor", phone: "+911234567081" });
    const [rohan, meera] = guests;
    const wife = { ...meera!, whatsappNumber: "+911234567082" };
    const quiet = { ...rohan!, phone: null };
    expect(whomToRing({ guests: [quiet, wife] })).toEqual({
      name: "Meera Kapoor",
      phone: "+911234567082",
    });
    expect(whomToRing({ guests: [quiet] })).toEqual({ name: "Rohan Kapoor", phone: null });
    expect(whomToRing({ guests: [] })).toEqual({ name: null, phone: null });
  });
});

describe("a call in words", () => {
  it("has what came of it, who called, and what they said", () => {
    expect(callLines(callFixture(), NOW)).toEqual({ value: "Nobody answered, Aman" });
    const back = callFixture({
      outcome: "call_back",
      note: "After work",
      callAgainOn: "2026-11-09",
    });
    expect(callLines(back, NOW)).toEqual({
      value: "Asked us to call again, Aman",
      detail: "After work. To call again on 9 November",
    });
    expect(keptWords(back, NOW)).toBe("They’re on the list again on 9 November");
    expect(keptWords(callFixture({ outcome: "wrong_number" }), NOW)).toMatch(/wrong number/);
  });

  it("has the four numbers, and out of how many a link was opened", () => {
    expect(callFigures(FIGURES).map(({ value, note }) => `${value} ${note}`)).toEqual([
      "210 From their link",
      "31 We wrote down",
      "296 Opened their link, of 342",
      "9 Never reached",
    ]);
    expect(callFigures({ ...FIGURES, linksSent: 0, linksOpened: 0 })[2]?.note).toBe(
      "Opened a link",
    );
  });
});
