import type { CalendarEntry } from "@ampm/core";

import { ok, type Route } from "../../test/api";
import { ENQUIRY_ID, OTHER_WEDDING_ID, WEDDING_ID } from "../weddings/weddings.test-utils";

/*
 * Test helpers for the team's calendar: a November with something of every kind on it, over two weddings, and the
 * answers the API gives. Today is Friday the 6th. Tests only.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000000c${suffix}`;

export const ANANYA = { id: WEDDING_ID, name: "Ananya & Kabir" };
export const KAPOOR = { id: OTHER_WEDDING_ID, name: "Kapoor and Shah" };

type EntryOf<Kind extends CalendarEntry["kind"]> = Extract<CalendarEntry, { readonly kind: Kind }>;

export const SANGEET: EntryOf<"function"> = {
  kind: "function",
  id: id("0001"),
  day: "2026-11-14",
  time: "19:30",
  until: "01:00",
  title: "Sangeet",
  typeKey: "sangeet",
  isConfirmed: true,
  isMine: true,
  wedding: KAPOOR,
};

export const WEDDING_DAY: EntryOf<"wedding"> = {
  kind: "wedding",
  id: OTHER_WEDDING_ID,
  day: "2026-11-15",
  time: null,
  title: "Kapoor and Shah",
  isMine: true,
  wedding: KAPOOR,
};

/** The reader's own shift, which starts before the function it is at. */
export const SHIFT: EntryOf<"shift"> = {
  kind: "shift",
  id: id("0009"),
  day: "2026-11-14",
  time: "16:00",
  until: "01:00",
  title: "Sangeet",
  role: "function_lead",
  isMine: true,
  wedding: KAPOOR,
};

export const VISIT: EntryOf<"visit"> = {
  kind: "visit",
  id: id("0003"),
  day: "2026-11-06",
  time: "11:00",
  title: "Raj Niwas Palace",
  isMine: false,
  wedding: ANANYA,
  enquiryId: ENQUIRY_ID,
  client: "The Sharma wedding",
  isConfirmed: false,
};

/** Due two days ago, and still to do. */
export const CHAIRS: EntryOf<"task"> = {
  kind: "task",
  id: id("0004"),
  day: "2026-11-04",
  time: null,
  title: "Count the chairs",
  isMine: true,
  wedding: ANANYA,
  owner: "Priya Manager",
};

export const DEPOSIT: EntryOf<"payment"> = {
  kind: "payment",
  id: id("0005"),
  day: "2026-11-06",
  time: null,
  title: "Deposit",
  isMine: false,
  wedding: KAPOOR,
};

export const DECOR: EntryOf<"answer"> = {
  kind: "answer",
  id: id("0006"),
  day: "2026-11-06",
  time: null,
  title: "Décor",
  isMine: false,
  wedding: ANANYA,
};

export const NOVEMBER: readonly CalendarEntry[] = [
  CHAIRS,
  VISIT,
  DEPOSIT,
  DECOR,
  SANGEET,
  WEDDING_DAY,
];

const PATH = "/projects-admin/calendar";
const LINK = `${PATH}/link`;

/** A link as the API makes one. */
export const NEW_LINK = {
  madeAt: "2026-11-06T06:30:00.000Z",
  path: `/calendar-feeds/cal_${"A".repeat(43)}.ics`,
};

/**
 * What the API answers for the calendar and the link to it. The entries are given whatever days are asked for, as
 * long as they are on them.
 */
export function calendarRoutes(
  entries: readonly CalendarEntry[] = NOVEMBER,
  madeAt: string | null = null,
): Record<string, Route> {
  return {
    [PATH]: () => ok({ entries }),
    [LINK]: (init) => {
      if (init?.method === "POST") return ok(NEW_LINK);
      return ok({ madeAt: init?.method === "DELETE" ? null : madeAt });
    },
  };
}
