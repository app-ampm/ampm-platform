import type { LateWedding, UnconfirmedWork, WeddingLate } from "@ampm/core";

import { OTHER_WEDDING_ID, WEDDING_ID } from "../weddings/weddings.test-utils";

/* What is late, for the tests of the panels that say so. The day is the weddings' own: 6 November 2026. */

export const TASK_ID = "018f0000-0000-7000-8000-000000100001";
export const MILESTONE_ID = "018f0000-0000-7000-8000-000000100002";
export const OPTION_ID = "018f0000-0000-7000-8000-000000100003";

export const NOTHING_LATE: WeddingLate = { tasks: null, payments: null, vendors: null };

export const inr = (minor: number) => ({ minor, currency: "INR" }) as const;

export const UNSIGNED: UnconfirmedWork = {
  category: "Music",
  function: "Sangeet",
  vendor: { optionId: OPTION_ID, name: "Raga Sound" },
  day: "2026-11-20",
};
export const UNCHOSEN: UnconfirmedWork = {
  category: "Photography",
  function: null,
  vendor: null,
  day: "2026-11-19",
};

export const LATE: WeddingLate = {
  tasks: {
    count: 4,
    oldest: { id: TASK_ID, title: "Confirm the mandap", dueDate: "2026-11-02" },
  },
  payments: {
    count: 1,
    owed: inr(125_000_000),
    oldest: { id: MILESTONE_ID, name: "The second part", dueDate: "2026-11-01", saysPaid: false },
  },
  vendors: [UNCHOSEN, UNSIGNED],
};

export const lateWeddingFixture = (overrides: Partial<LateWedding> = {}): LateWedding => ({
  wedding: {
    id: WEDDING_ID,
    name: "Ananya & Kabir",
    dateFrom: "2026-11-19",
    dateTo: "2026-11-21",
  },
  ...LATE,
  ...overrides,
});

/** One more wedding, with a late task and nothing else. */
export const OTHER_LATE: LateWedding = {
  wedding: {
    id: OTHER_WEDDING_ID,
    name: "Rhea & Aarav",
    dateFrom: "2027-02-12",
    dateTo: "2027-02-14",
  },
  ...NOTHING_LATE,
  tasks: { count: 1, oldest: { id: TASK_ID, title: "Send the brief", dueDate: "2026-11-05" } },
};
