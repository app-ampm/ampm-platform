import { indiaDate, type PaymentRemindersPolicy } from "@ampm/core";

const DAY_MS = 24 * 60 * 60 * 1000;

/** An invoice the family has, by its day, and when they last heard of it. */
export interface Reminded {
  readonly dueDate: Date;
  readonly sentAt: Date | null;
  readonly remindedAt: Date | null;
}

export type ReminderKey = "payment.due_soon" | "payment.late";

/** The day in India they last heard of it: when it was sent, or when they were reminded since. */
export function lastTold({ sentAt, remindedAt }: Reminded): Date | null {
  const days = [sentAt, remindedAt].flatMap((moment) => (moment ? [indiaDate(moment)] : []));
  return days.reduce<Date | null>((last, day) => (last && last >= day ? last : day), null);
}

/** The days its reminders go out: one before it is due, and then, from the day after, every so many days. */
function scheduleOf(dueDate: Date, policy: PaymentRemindersPolicy): Date[] {
  const { remindDaysBefore, remindLateEveryDays, remindLateTimes } = policy;
  const at = (days: number) => new Date(dueDate.getTime() + days * DAY_MS);
  const before = remindDaysBefore === 0 ? [] : [at(-remindDaysBefore)];
  const late = Array.from({ length: remindLateTimes }, (_, turn) =>
    at(1 + turn * remindLateEveryDays),
  );
  return [...before, ...late];
}

/**
 * The reminder of an invoice that is due to go today, or null. It goes on its day, or on the first run after it when
 * a day was missed; several that were missed (the wedding was on hold) go as one. Whatever the family heard since
 * that day stands in for it, by hand or not.
 *
 * @example
 * reminderDue({ dueDate, sentAt, remindedAt: null }, policy, new Date()); // "payment.due_soon"
 */
export function reminderDue(
  invoice: Reminded,
  policy: PaymentRemindersPolicy,
  now: Date,
): ReminderKey | null {
  const today = indiaDate(now);
  const latest = scheduleOf(invoice.dueDate, policy)
    .filter((day) => day <= today)
    .at(-1);
  if (!latest) return null;
  const told = lastTold(invoice);
  if (told !== null && told >= latest) return null;
  if (today > invoice.dueDate) return latest > invoice.dueDate ? "payment.late" : null;
  return "payment.due_soon";
}
