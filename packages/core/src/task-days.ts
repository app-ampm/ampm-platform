import { indiaDate, indiaDay } from "./dates";

/** When an open task is due, as the board groups them (TW-70). `undated` ones have no day at all. */
export const TASK_WHENS = ["late", "today", "week", "later", "undated"] as const;
export type TaskWhen = (typeof TASK_WHENS)[number];

/** How many days after today "the next seven days" holds. */
const WEEK_DAYS = 7;

/** The last day "the next seven days" holds, as a day on the calendar: "2026-12-30" on the 23rd. */
export const taskWeekEnds = (now: Date): string =>
  indiaDate(now, WEEK_DAYS).toISOString().slice(0, 10);

/**
 * When a task is due, by India's day, the one the team's work is counted in. One due earlier today is still
 * today's: a task is late once its day is over.
 *
 * @example
 * taskWhen("2026-12-22", new Date("2026-12-23T06:00:00.000Z")); // "late"
 * taskWhen(null, new Date()); // "undated"
 */
export function taskWhen(dueDate: string | null, now: Date): TaskWhen {
  if (dueDate === null) return "undated";
  const today = indiaDay(now);
  if (dueDate < today) return "late";
  if (dueDate === today) return "today";
  return dueDate <= taskWeekEnds(now) ? "week" : "later";
}
