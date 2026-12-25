import { addDays, type GuestRemindersPolicy } from "@ampm/core";

/*
 * On which day a home that has not answered hears from AMPM again (U-5, AC-10.10, D-375). Days in India, as text. Nothing
 * here looks at whether it has answered since: that is asked when the day comes.
 */

/** What a home was asked so far. */
export interface AskedSoFar {
  /** The day the first invitation reached out to it; null when none did. */
  readonly invitedOn: string | null;
  /** How many reminders it had, one that failed or was called off too, and the day of the last. */
  readonly reminders: number;
  readonly remindedOn: string | null;
}

const later = (one: string, other: string): string => (one > other ? one : other);

/**
 * The day its next reminder is due: so many days after the invitation for each, and as many since the last one, so two
 * never follow each other closely when the first went late. Null when it had them all, or was never invited.
 *
 * @example
 * reminderDay({ invitedOn: "2026-11-01", reminders: 1, remindedOn: "2026-11-10" }, policy); // "2026-11-17"
 */
export function reminderDay(
  { invitedOn, reminders, remindedOn }: AskedSoFar,
  { everyDays, times }: Pick<GuestRemindersPolicy, "everyDays" | "times">,
): string | null {
  if (invitedOn === null || reminders >= times) return null;
  const due = addDays(invitedOn, everyDays * (reminders + 1));
  return remindedOn === null ? due : later(due, addDays(remindedOn, everyDays));
}

/**
 * The day from which somebody calls it: once the time for all its reminders is over, whether they went out or not.
 *
 * @example
 * callDay({ invitedOn: "2026-11-01", reminders: 2, remindedOn: "2026-11-15" }, policy); // "2026-11-17"
 */
export function callDay(
  { invitedOn, remindedOn }: AskedSoFar,
  { everyDays, times, callAfterDays }: GuestRemindersPolicy,
): string | null {
  if (invitedOn === null) return null;
  const last = addDays(invitedOn, everyDays * times);
  return addDays(remindedOn === null ? last : later(last, remindedOn), callAfterDays);
}
