import { describe, expect, it } from "vitest";

import { comparable, isNamed } from "./rsvp-names.js";
import {
  guestSessionRefusal,
  guestSessionTokenFrom,
  hashGuestSession,
  mintGuestSession,
  needsSeen,
} from "./rsvp-session-rules.js";

/* Whose name it is, and how long a guest's session goes on (AC-10.11, AC-17.7, D-364). */

const SEN = {
  name: "Sen family",
  guests: [
    { salutation: "Mrs", firstName: "Asha", lastName: "D’Souza-Sen" },
    { salutation: null, firstName: "आशा", lastName: null },
  ],
};

describe("a name on the list", () => {
  it.each([
    "Asha D'Souza Sen",
    "  asha   d souza-sen ",
    "MRS. ASHA D’SOUZA SEN",
    "Sen Family",
    "आशा",
  ])("is found as %j", (typed) => {
    expect(isNamed(SEN, typed)).toBe(true);
  });

  it.each(["Asha", "Asha Sen", "Sen", "", " . ", "आशी", "Asha D'Souza Senn", "Mrs"])(
    "is not found as %j",
    (typed) => {
      expect(isNamed(SEN, typed)).toBe(false);
    },
  );

  it("loses its accents and keeps a Hindi vowel", () => {
    expect(comparable("ANDRÉ Müller")).toBe("andre muller");
    expect(comparable("की")).not.toBe(comparable("का"));
  });
});

describe("a guest's session", () => {
  const now = new Date("2027-01-10T10:00:00Z");
  const ago = (minutes: number): Date => new Date(now.getTime() - minutes * 60_000);
  const live = {
    startedAt: ago(30),
    lastSeenAt: ago(5),
    confirmedAt: ago(29),
    endedAt: null,
    isLinkOpen: true,
    isHouseholdThere: true,
  };

  it.each([
    ["goes on", {}, null],
    [
      "goes on a minute short of two hours without a press",
      { startedAt: ago(300), lastSeenAt: ago(119) },
      null,
    ],
    [
      "ends two hours after the last press",
      { startedAt: ago(300), lastSeenAt: ago(120) },
      "session_expired",
    ],
    ["ends twelve hours after it began", { startedAt: ago(720) }, "session_expired"],
    ["ends when it is left", { endedAt: ago(1) }, "session_ended"],
    [
      "ends with its link, whatever else is wrong",
      { isLinkOpen: false, endedAt: ago(1) },
      "link_closed",
    ],
    ["ends with its household", { isHouseholdThere: false, endedAt: ago(1) }, "household_gone"],
    ["reads nothing before the yes", { confirmedAt: null }, "not_confirmed"],
  ])("%s", (_what, change, reason) => {
    expect(guestSessionRefusal({ ...live, ...change }, now, { needsYes: true })).toBe(reason);
  });

  it("may say yes before it has", () => {
    const unsaid = { ...live, confirmedAt: null };
    expect(guestSessionRefusal(unsaid, now, { needsYes: false })).toBeNull();
  });

  it("is seen again at most once a minute", () => {
    expect([needsSeen(ago(0.5), now), needsSeen(ago(1), now)]).toEqual([false, true]);
  });

  it("has a token of its own, read from a Bearer alone", () => {
    const { token, hash } = mintGuestSession();
    expect(token).toMatch(/^rvs_[A-Za-z0-9_-]{43}$/);
    expect(hash).toBe(hashGuestSession(token));
    expect(mintGuestSession().token).not.toBe(token);
    expect(guestSessionTokenFrom(`Bearer ${token}`)).toBe(token);
    for (const header of [
      undefined,
      "",
      token,
      `Basic ${token}`,
      `Bearer ${token} x`,
      "Bearer hfs_x",
    ]) {
      expect(guestSessionTokenFrom(header), String(header)).toBeNull();
    }
  });
});
