import type { HomeCallReason } from "@ampm/core";

import { householdFixture } from "../guests/guests.test-utils";
import {
  callFigures,
  callLines,
  callsTitle,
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
    expect(callsTitle(undefined)).toBe("Calls and links");
    expect(callsTitle({ now: 0, mine: 0, later: 3 })).toBe("Nobody to call");
    expect(callsTitle({ now: 1, mine: 0, later: 0 })).toBe("1 home to call");
    expect(callsTitle({ now: 23, mine: 2, later: 0 })).toBe("23 homes to call");
  });

  it("says who they are and why", () => {
    expect(homeLine(homeFixture(), NOW)).toBe("3 people, groom’s side. No answer since 3 Nov");
    expect(because("quiet", { openedAt: "2026-11-04T06:30:00.000Z" })).toBe(
      "Opened their link on 4 Nov, no answer",
    );
    expect(because("quiet", { askedAt: null })).toBe("No answer yet");
    expect(because("asked_back")).toBe("Asked us to call on 5 Nov");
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

  it("says how often they were called, or when it is time again", () => {
    expect([0, 1, 3].map(triesWords)).toEqual(["Not called", "1 try", "3 tries"]);
    expect(rowEnd(homeFixture({ tries: 2 }), "now", NOW)).toBe("2 tries");
    expect(rowEnd(homeFixture({ from: "2026-11-14" }), "later", NOW)).toBe("14 Nov");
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
      detail: "After work. To call again on 9 Nov",
    });
    expect(keptWords(back, NOW)).toBe("They’re on the list again on 9 Nov");
    expect(keptWords(callFixture({ outcome: "wrong_number" }), NOW)).toMatch(/wrong number/);
  });

  it("has the four numbers, and no share of nothing", () => {
    expect(callFigures(FIGURES).map(({ value }) => value)).toEqual([
      "296 of 342",
      "9",
      "210",
      "31",
    ]);
    expect(callFigures(FIGURES)[0]?.caption).toBe("87% of those sent one");
    expect(callFigures({ ...FIGURES, linksSent: 0, linksOpened: 0 })[0]).toMatchObject({
      value: "0",
      caption: "No home was sent its link yet",
    });
  });
});
