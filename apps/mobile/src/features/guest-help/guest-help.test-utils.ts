import type { GuestHelpItem, GuestHelpMaybe, GuestLink, MeResponse } from "@ampm/core";

import type { Route } from "../../test/api";
import {
  guestsApi,
  KAPOOR_ID,
  NEW_HOUSEHOLD_ID,
  ok,
  WEDDING,
  type WeddingsApi,
} from "../guests/guests.test-utils";

/*
 * Test helpers for the guests who need help (D-370): somebody nobody found, somebody whose link stopped, and a
 * household that asks for a change. Tests only; every name and number is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000001b${suffix}`;

export const VIKRAM_ID = id("0001");
export const SUNITA_ID = id("0002");
export const ROHAN_ASK_ID = id("0003");
export const AMAN_ID = id("0011");
export const LINK_ID = id("0021");

export const HELP = `${WEDDING}/guest-help`;
export const LINKS = `${WEDDING}/guest-links`;
export const LINK_URL = "https://ampm.example/rsvp#k=rvl_made-up";

export const KAPOORS: GuestHelpMaybe = {
  id: KAPOOR_ID,
  name: "Kapoor",
  side: "groom",
  people: 3,
  guest: "Rohan Kapoor",
  hasNumber: true,
};
const IYERS: GuestHelpMaybe = {
  id: NEW_HOUSEHOLD_ID,
  name: "Iyer",
  side: "bride",
  people: 1,
  guest: "Vikram Iyer",
  hasNumber: false,
};

const BASE: GuestHelpItem = {
  id: VIKRAM_ID,
  kind: "match",
  status: "open",
  name: "Vikram Das",
  phone: "+911234567001",
  email: null,
  message: null,
  answerBy: null,
  link: { scope: "side", side: "groom" },
  maybe: [KAPOORS, IYERS],
  household: null,
  takenBy: null,
  note: null,
  resolvedAt: null,
  timesAsked: 2,
  createdAt: "2026-11-05T06:00:00.000Z",
};

export const notFoundCall = (overrides: Partial<GuestHelpItem> = {}): GuestHelpItem => ({
  ...BASE,
  ...overrides,
});

export const linkCall: GuestHelpItem = notFoundCall({
  id: SUNITA_ID,
  kind: "new_link",
  name: "Sunita Rao",
  maybe: [],
  timesAsked: 1,
});

export const changeCall = (overrides: Partial<GuestHelpItem> = {}): GuestHelpItem =>
  notFoundCall({
    id: ROHAN_ASK_ID,
    kind: "correction",
    name: "Rohan Kapoor",
    email: "rohan@example.com",
    message: "Meera can’t come to the Haldi after all.",
    answerBy: "whatsapp",
    link: { scope: "household", side: null },
    maybe: [],
    household: { id: KAPOOR_ID, name: "Kapoor" },
    timesAsked: 1,
    ...overrides,
  });

export const linkFixture = (overrides: Partial<GuestLink> = {}): GuestLink => ({
  id: LINK_ID,
  scope: "household",
  side: null,
  household: { id: KAPOOR_ID, name: "Kapoor" },
  state: "open",
  url: LINK_URL,
  lastDay: null,
  opensUntil: "2027-02-13",
  timesOpened: 0,
  lastOpenedAt: null,
  createdAt: "2026-11-01T06:30:00.000Z",
  stoppedAt: null,
  ...overrides,
});

const page = (items: readonly unknown[]) => ok({ items, nextCursor: null });

/** The guests API with who needs help: `calls` wait, and every write answers with the first of them. */
export function helpApi(
  me: MeResponse,
  calls: readonly GuestHelpItem[],
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  const [first = notFoundCall()] = calls;
  const ones = calls.flatMap((call) => [
    [`${HELP}/${call.id}`, () => ok(call)] as const,
    ...["give", "match", "sort", "close"].map(
      (how) => [`${HELP}/${call.id}/${how}`, () => ok(first)] as const,
    ),
  ]);
  return guestsApi(me, {
    [HELP]: () => page(calls),
    [`${HELP}/counts`]: () => ok({ open: calls.length, yours: 0 }),
    [`${HELP}/people`]: () => ok({ items: [{ id: AMAN_ID, name: "Aman Verma", isOnTeam: true }] }),
    [LINKS]: () => page([]),
    ...Object.fromEntries(ones),
    ...routes,
  });
}
