import type { MeResponse, StaffDashboard } from "@ampm/core";

import { ok, type FetchFn, type Route } from "../../test/api";
import { calendarRoutes } from "../calendar/calendar.test-utils";
import { conversation } from "../chat/chat.fixtures";
import { enquiryFixture } from "../consultancy-admin/consultancy-admin.test-utils";
import { overviewFixture, taskRoutes } from "../tasks/tasks.test-utils";
import { inr, lateWeddingFixture } from "../wedding-late/late.test-utils";
import { NO_VIEWS } from "../wedding-payments/wedding-payments.test-utils";
import {
  COUNTS,
  PARKING,
  queueApi,
  REQUESTS,
  SONGS,
} from "../wedding-requests/wedding-requests.test-utils";

/*
 * Test helpers for the team's home in the new look: a busy day and a day with nothing on it, as the API answers for
 * someone who may read all of it. What a role may not open is for the app to leave out. Friday 6 November 2026, noon
 * in India. Tests only.
 */

export const BUSY_DAY: StaffDashboard = {
  leads: { new: 6, newThisWeek: 2 },
  enquiries: { waiting: 5, hotelReplied: 0 },
  hotels: { staleRates: 3, maxAgeDays: 90 },
  subscriptions: { expiring: 4, noticeDays: 7 },
};
export const EMPTY_DAY: StaffDashboard = {
  leads: { new: 0, newThisWeek: 0 },
  enquiries: { waiting: 0, hotelReplied: 0 },
  hotels: { staleRates: 0, maxAgeDays: 90 },
  subscriptions: { expiring: 0, noticeDays: 7 },
};

/** Asked 41 minutes ago, with nobody on it: past the 15 the rules set. */
export const LATE_CHAT = conversation({
  accountName: "Sana Qureshi",
  status: "open",
  assignee: null,
  lastMessage: {
    senderType: "client",
    body: "Is March too warm?",
    createdAt: "2026-11-06T05:49:00.000Z",
  },
  lastMessageAt: "2026-11-06T05:49:00.000Z",
});
/** Sent three hours ago. */
export const ENQUIRY = enquiryFixture({ submittedAt: "2026-11-06T03:30:00.000Z" });

/** Two payments late and one coming in. */
export const FAMILIES_OWE = {
  ...NO_VIEWS,
  late: { count: 2, owed: inr(180_000_000) },
  soon: { count: 1, owed: inr(142_000_000) },
};
export const TO_PAY = {
  ...NO_VIEWS,
  late: { count: 1, owed: inr(6_000_000) },
  soon: { count: 1, owed: inr(74_000_000) },
};

export const CHATS = "/chat/conversations";
export const FAMILIES = "/projects-admin/payment-milestones";
export const BILLS = "/projects-admin/bills";
export const LATE_WEDDINGS = "/projects-admin/late";
export const CALENDAR = "/projects-admin/calendar";
const ENQUIRIES = "/consultancy-admin/enquiries";

type Routes = Readonly<Record<string, Route>>;

const page = (...items: readonly unknown[]) => ok({ items, nextCursor: null });
const owed =
  (views: unknown): Route =>
  () =>
    ok({ items: [], nextCursor: null, views });

const BUSY: Routes = {
  "/dashboard": () => ok(BUSY_DAY),
  [CHATS]: () => page(LATE_CHAT),
  "/chat/console": () => ok({ cannedReplies: [], unassignedAlertMinutes: 15 }),
  [ENQUIRIES]: () => page(ENQUIRY),
  [LATE_WEDDINGS]: () => ok({ items: [lateWeddingFixture()] }),
  [FAMILIES]: owed(FAMILIES_OWE),
  [BILLS]: owed(TO_PAY),
  ...taskRoutes(),
  ...calendarRoutes(),
};

const NONE_DUE = overviewFixture({
  counts: { late: 0, today: 0, week: 2, later: 0, undated: 0 },
});

/** What answers otherwise on a day with nothing on it. */
export const QUIET: Routes = {
  "/dashboard": () => ok(EMPTY_DAY),
  [CHATS]: () => page(),
  [ENQUIRIES]: () => page(),
  [REQUESTS]: () => page(),
  [LATE_WEDDINGS]: () => ok({ items: [] }),
  [FAMILIES]: owed(NO_VIEWS),
  [BILLS]: owed(NO_VIEWS),
  "/tasks/overview": () => ok(NONE_DUE),
  ...calendarRoutes([]),
};

export interface HomeApi {
  readonly fetch: FetchFn;
  /** Every path that was read, once each. */
  readonly asked: () => readonly string[];
}

/**
 * The API on a busy day for someone, unless `routes` says otherwise.
 *
 *   homeApi(withTeamLook({ roles: ["CD"] }), QUIET);
 */
export function homeApi(me: MeResponse, routes: Routes = {}): HomeApi {
  const asked = new Set<string>();
  const queue = queueApi([PARKING, SONGS], {
    me,
    counts: { ...COUNTS, forYou: 2 },
    routes: { ...BUSY, ...routes },
  });
  return {
    fetch: (input, init) => {
      const { pathname } = new URL(String(input));
      asked.add(pathname);
      const requests = pathname === REQUESTS ? routes[REQUESTS] : undefined;
      return requests ? Promise.resolve(requests(init)) : queue.fetch(input, init);
    },
    asked: () => [...asked].sort(),
  };
}
