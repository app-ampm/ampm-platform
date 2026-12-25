import type { GuestCall, GuestCallFigures, HomesToCallPage, HomeToCall } from "@ampm/core";

import type { Route } from "../../test/api";
import { KAPOOR, KAPOOR_ID, ok, WEDDING } from "../guests/guests.test-utils";

/*
 * Test helpers for whom to call (D-375): two homes on the list, a call to one of them, and the routes that answer for
 * them. Tests only; every name and number is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000001e${suffix}`;

export const CALLS = `${WEDDING}/guest-calls`;
export const KAPOOR_CALLS = `${KAPOOR}/calls`;
export const RAO_ID = id("0001");

export const callFixture = (overrides: Partial<GuestCall> = {}): GuestCall => ({
  id: id("0011"),
  outcome: "no_answer",
  note: null,
  callAgainOn: null,
  calledAt: "2026-11-06T06:30:00.000Z",
  calledBy: { id: id("0021"), name: "Aman Verma" },
  ...overrides,
});

export const homeFixture = (overrides: Partial<HomeToCall> = {}): HomeToCall => ({
  household: { id: KAPOOR_ID, name: "Kapoor", side: "groom", language: "hi" },
  people: 3,
  to: "Rohan Kapoor",
  phone: "+911234567081",
  reason: "quiet",
  from: "2026-11-05",
  askedAt: "2026-11-03T06:30:00.000Z",
  openedAt: null,
  tries: 0,
  lastCall: null,
  ...overrides,
});
export const RAO = homeFixture({
  household: { id: RAO_ID, name: "Rao", side: "bride", language: "en" },
  people: 1,
  to: null,
  phone: null,
  reason: "no_answer",
  tries: 2,
  lastCall: callFixture(),
});

export const homesPage = (
  items: readonly HomeToCall[] = [homeFixture(), RAO],
  counts: Partial<HomesToCallPage["counts"]> = {},
) => ok({ items, nextCursor: null, counts: { now: items.length, mine: 0, later: 0, ...counts } });

export const FIGURES: GuestCallFigures = {
  linksSent: 342,
  linksOpened: 296,
  notReached: 9,
  repliedOnline: 210,
  repliedToUs: 31,
};

/** What a wedding's calls answer. */
export const CALL_ROUTES: Readonly<Record<string, Route>> = {
  [CALLS]: () => homesPage(),
  [`${CALLS}/figures`]: () => ok(FIGURES),
  [KAPOOR_CALLS]: (init) =>
    init?.method === "POST" ? ok(callFixture({ outcome: "answered" })) : ok({ items: [] }),
  [`${WEDDING}/households/${RAO_ID}/calls`]: () => ok({ items: [callFixture()] }),
};
