import { indiaDate } from "@ampm/core";

/** The days a reminder looks at, as stored days: today, up to but not including `before`. */
export interface ReminderWindow {
  readonly from: Date;
  readonly before: Date;
}

/** What is due a reminder: the record, and the request its notice opens. */
export interface ReminderDue {
  readonly id: string;
  readonly enquiryId: string;
}

/**
 * Today and the `days` after it in India, or null when the reminder is turned off (0 days).
 *
 * @example
 * reminderWindow(1, new Date("2026-12-21T03:30:00Z")); // from 21 Dec, before 23 Dec
 */
export function reminderWindow(days: number, now: Date): ReminderWindow | null {
  return days === 0 ? null : { from: indiaDate(now), before: indiaDate(now, days + 1) };
}
