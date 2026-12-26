import type {
  FunctionHeadcount,
  Guest,
  GuestFunction,
  GuestHeadcount,
  GuestInvited,
  GuestListItem,
  GuestSettings,
  Household,
  HouseholdOptions,
  MeResponse,
} from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { numbersFixture } from "../given-numbers/given-numbers.fixtures";
import {
  OTHER_WEDDING_ID,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
  weddingSummaryFixture,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

export {
  failure,
  ok,
  OTHER_WEDDING_ID,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingSummaryFixture,
  written,
  type WeddingsApi,
} from "../weddings/weddings.test-utils";

/*
 * Test helpers for the guest screens (D-357): a wedding with two functions, a household of three, a list of two, and an
 * API that answers for them by path and keeps what was sent. Tests only; every name and number is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000001a${suffix}`;

export const KAPOOR_ID = id("0001");
export const NEW_HOUSEHOLD_ID = id("0002");
export const ROHAN_ID = id("0011");
export const MEERA_ID = id("0012");
export const VED_ID = id("0013");
export const LATA_ID = id("0014");
export const HALDI_ID = id("0021");
export const SANGEET_ID = id("0022");
export const AUNT_ID = id("0031");

export const GUESTS = "/guests-admin/guests";
export const WEDDING = `/projects-admin/weddings/${WEDDING_ID}`;
export const HOUSEHOLDS = `${WEDDING}/households`;
export const KAPOOR = `${HOUSEHOLDS}/${KAPOOR_ID}`;

const HALDI: GuestFunction = { id: HALDI_ID, name: "Haldi", kind: "haldi", date: "2027-02-12" };
const SANGEET: GuestFunction = {
  id: SANGEET_ID,
  name: "Sangeet",
  kind: "sangeet",
  date: "2027-02-13",
};

const asked = ({ id: functionId, name, kind }: GuestFunction): GuestInvited => ({
  functionId,
  name,
  kind,
  status: "no_response",
});

export const optionsFixture = (overrides: Partial<HouseholdOptions> = {}): HouseholdOptions => ({
  tiers: ["Family", "Friends"],
  invitedBy: [{ id: AUNT_ID, name: "Neelam Sharma" }],
  functions: [HALDI, SANGEET],
  ...overrides,
});

const MAIN: Guest = {
  id: ROHAN_ID,
  salutation: null,
  firstName: "Rohan",
  lastName: "Kapoor",
  relationToCouple: "Groom’s cousin",
  ageBand: "adult",
  age: null,
  isPrimary: true,
  phone: "+911234567081",
  whatsappNumber: null,
  email: "rohan@example.com",
  city: null,
  country: null,
  dietaryPreference: "veg",
  specialRequests: null,
  status: "invited",
  source: "ampm_entry",
  invitedTo: [asked(HALDI), asked(SANGEET)],
  updatedAt: "2026-11-01T06:30:00.000Z",
};

const companion = (overrides: Partial<Guest>): Guest => ({
  ...MAIN,
  relationToCouple: null,
  isPrimary: false,
  phone: null,
  email: null,
  dietaryPreference: null,
  invitedTo: [],
  ...overrides,
});

/** The main contact, somebody nobody has asked about food, and a child. */
export const householdFixture = (overrides: Partial<Household> = {}): Household => ({
  id: KAPOOR_ID,
  projectId: WEDDING_ID,
  name: "Kapoor",
  side: "groom",
  tier: "Family",
  language: "hi",
  maxAdditionalGuests: 2,
  takesWhatsapp: false,
  invitedBy: { id: AUNT_ID, name: "Neelam Sharma" },
  source: "ampm_entry",
  guests: [
    MAIN,
    companion({ id: MEERA_ID, firstName: "Meera", invitedTo: [asked(HALDI)] }),
    companion({ id: VED_ID, firstName: "Ved", ageBand: "child", age: 8 }),
  ],
  updatedAt: "2026-11-01T06:30:00.000Z",
  ...overrides,
});

/** The household as somebody reads it who may not see who is asked to what (nobody has it so today). */
export const withoutReplies = (household: Household): Household => ({
  ...household,
  guests: household.guests.map(({ invitedTo: _invitedTo, ...guest }) => guest),
});

function listed({
  relationToCouple: _relation,
  city: _city,
  country: _country,
  specialRequests: _requests,
  updatedAt: _updatedAt,
  ...guest
}: Guest): Omit<GuestListItem, "projectId" | "household"> {
  return guest;
}

export const rohanListed: GuestListItem = {
  ...listed(MAIN),
  projectId: WEDDING_ID,
  household: { id: KAPOOR_ID, name: "Kapoor", side: "groom", tier: "Family", guests: 3 },
};

export const lataListed: GuestListItem = {
  ...listed(companion({ id: LATA_ID, firstName: "Lata", lastName: "Iyer", isPrimary: true })),
  projectId: WEDDING_ID,
  household: { id: NEW_HOUSEHOLD_ID, name: "Iyer", side: "bride", tier: null, guests: 1 },
};

export const COUNTS = {
  guests: 340,
  households: 118,
  sides: [
    { side: "bride", guests: 180 },
    { side: "groom", guests: 160 },
  ],
  diets: [{ diet: "veg", guests: 340 }],
};

const countedAt = (fn: GuestFunction, startTime: string | null): FunctionHeadcount => ({
  ...fn,
  startTime,
  invited: 30,
  coming: 22,
  notComing: 3,
  maybe: 1,
  noReply: 4,
  diets: [
    { diet: "veg", guests: 14 },
    { diet: "non_veg", guests: 8 },
  ],
  children: 5,
  infants: 0,
});

/** How many come to each of the two functions. */
export const headcountFixture = (overrides: Partial<GuestHeadcount> = {}): GuestHeadcount => ({
  functions: [countedAt(HALDI, "10:00"), countedAt(SANGEET, null)],
  people: { invited: 40, coming: 25, waiting: 5 },
  households: { invited: 14, waiting: 3 },
  ...overrides,
});

/** A staff `/me` once both switches are on. */
export const guestsMe = (
  roles: MeResponse["roles"],
  overrides: Partial<MeResponse> = {},
): MeResponse => weddingsMe(roles, { features: ["weddings", "guests"], ...overrides });

/** Two weddings under way, for the pages that ask which. */
export const TWO_WEDDINGS: Readonly<Record<string, Route>> = {
  "/projects-admin/weddings": () =>
    ok({
      items: [
        weddingSummaryFixture(),
        weddingSummaryFixture({ id: OTHER_WEDDING_ID, name: "Diya & Arjun" }),
      ],
      nextCursor: null,
    }),
};

const isRead = (init: RequestInit | undefined): boolean =>
  init?.method === undefined || init.method === "GET";

const removed = (one: string) => ok({ id: one, removed: true });

/** What one household and each of its parts answer. */
const ONE_HOUSEHOLD: Readonly<Record<string, Route>> = {
  [KAPOOR]: (init) => (init?.method === "DELETE" ? removed(KAPOOR_ID) : ok(householdFixture())),
  [`${KAPOOR}/guests`]: () => ok(householdFixture()),
  [`${KAPOOR}/needs`]: () =>
    ok({ guests: [{ guestId: MEERA_ID, allergiesText: "Peanuts", accessibilityNeeds: null }] }),
  [`${KAPOOR}/notes`]: (init) =>
    isRead(init)
      ? ok({
          internalNotes: "Seat them near the family.",
          guests: [{ guestId: MEERA_ID, internalNotes: "Rings after six." }],
        })
      : ok({ internalNotes: null }),
  [`${KAPOOR}/replies`]: (init) =>
    isRead(init)
      ? ok({
          items: [
            {
              id: id("0041"),
              channel: "phone",
              submittedAt: "2026-11-01T06:30:00.000Z",
              writtenBy: "Zoya Khan",
              people: 2,
              coming: 1,
            },
          ],
        })
      : ok(householdFixture()),
  [`${KAPOOR}/calls`]: () => ok({ items: [] }),
  [`${WEDDING}/guests/${ROHAN_ID}`]: () => ok(householdFixture()),
  [`${WEDDING}/guests/${MEERA_ID}`]: () => ok(householdFixture()),
  [`${WEDDING}/guests/${MEERA_ID}/needs`]: () =>
    ok({ allergiesText: null, accessibilityNeeds: null }),
  [`${WEDDING}/guests/${MEERA_ID}/notes`]: () => ok({ internalNotes: null }),
};

/** How the wedding asks, as somebody set it. */
export const GUEST_SETTINGS: GuestSettings = {
  replyBy: "2027-01-10",
  rsvpPhone: "+911234567090",
  rsvpHours: "10 am to 7 pm",
  asksTravel: true,
  asksRooms: false,
  asksIdentity: false,
  canAskIdentity: false,
  isShownToFamily: false,
};

/** What the list, its counts and a wedding's own answers are. */
const THE_LIST: Readonly<Record<string, Route>> = {
  [GUESTS]: () => ok({ items: [rohanListed, lataListed], nextCursor: null }),
  [`${GUESTS}/counts`]: () => ok(COUNTS),
  [HOUSEHOLDS]: () => ok(householdFixture({ id: NEW_HOUSEHOLD_ID, name: "Bose" })),
  [`${HOUSEHOLDS}/options`]: () => ok(optionsFixture()),
  [`${WEDDING}/guests/functions`]: () => ok({ changed: 2 }),
  [`${WEDDING}/guests/headcount`]: () => ok(headcountFixture()),
  [`${WEDDING}/given-numbers`]: () => ok({ functions: [numbersFixture({ id: HALDI_ID })] }),
  [`${WEDDING}/guests/headcount/needs`]: () =>
    ok({
      guests: [
        {
          guestId: MEERA_ID,
          allergiesText: "Peanuts",
          accessibilityNeeds: null,
          salutation: null,
          firstName: "Meera",
          lastName: "Kapoor",
          household: { id: KAPOOR_ID, name: "Kapoor" },
          comingTo: [HALDI_ID],
        },
      ],
    }),
  [`${WEDDING}/guest-settings`]: () => ok(GUEST_SETTINGS),
};

/** The API for the guest screens, where no wedding is closing; `routes` replaces or adds a path's answer. */
export function guestsApi(
  me: MeResponse,
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  const { sent, fetch } = weddingsApi(me, { ...THE_LIST, ...ONE_HOUSEHOLD, ...routes });
  return {
    sent,
    fetch: (input, init) =>
      String(input).includes("view=closing")
        ? Promise.resolve(ok({ items: [], nextCursor: null }))
        : fetch(input, init),
  };
}
