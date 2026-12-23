import type { TaskStatus, WeddingChange, WeddingChangeFacts } from "@ampm/core";

import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import { PRIYA, SANGEET, ZOYA } from "../wedding-requests/wedding-requests.test-utils";

/* Test fixtures for a wedding's large changes, as the team reads them on 6 November 2026. */

const id = (last: string): string => `018f0000-0000-7000-8000-0000000d${last.padStart(4, "0")}`;

const LAWN = { id: id("a1"), name: "The lake lawn" };
const DURBAR = { id: id("a2"), name: "The Durbar Hall" };
export const FLOWERS_LINE = { id: id("a3"), title: "Flowers" };
export const REQUEST = { id: id("a4"), title: "Twenty more guests", number: 31 };

/** One of each kind. */
export const FACTS = {
  dates: {
    kind: "wedding_dates",
    before: { dateFrom: "2027-02-12", dateTo: "2027-02-14" },
    after: { dateFrom: "2027-02-19", dateTo: "2027-02-21" },
  },
  hotel: { kind: "main_hotel", before: LAWN, after: null },
  day: {
    kind: "function_date",
    function: SANGEET,
    before: "2027-02-12",
    after: "2027-02-13",
  },
  place: { kind: "function_venue", function: SANGEET, before: LAWN, after: DURBAR },
  line: {
    kind: "budget_line",
    line: FLOWERS_LINE,
    before: rupees(500_000),
    after: rupees(560_000),
  },
  total: { kind: "budget_total", before: rupees(2_000_000), after: rupees(1_880_000) },
  request: {
    kind: "client_request",
    request: REQUEST,
    line: FLOWERS_LINE,
    amount: rupees(70_000),
  },
} as const satisfies Record<string, WeddingChangeFacts>;

export const TASK_OF_YOURS = id("b1");

const lookOf = (person: { id: string; name: string }, status: TaskStatus, isYours = false) => ({
  taskId: isYours ? TASK_OF_YOURS : id(`b${person.id.at(-1)}`),
  person: { id: person.id, name: person.name },
  status,
  isYours,
});

/** Priya and Zoya have still to look, and Priya reads it. */
export function changeFixture(
  what: WeddingChangeFacts,
  overrides: Partial<WeddingChange> = {},
): WeddingChange {
  return {
    id: id("1"),
    what,
    changedAt: "2026-11-05T06:30:00.000Z",
    changedBy: { id: ZOYA.id, name: "Eva Admin" },
    asked: 2,
    waiting: 2,
    reviews: [lookOf(PRIYA, "not_started", true), lookOf(ZOYA, "in_progress")],
    ...overrides,
  };
}
