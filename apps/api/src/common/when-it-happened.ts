/**
 * When something a phone tells of really happened (D-401): its own word for it, for a phone without a signal tells
 * later, and never a moment that has not come yet, for a phone's clock may run ahead.
 *
 * @example
 * whenItHappened("2027-02-13T14:05:00.000Z", now); // that moment, or `now` when it lies ahead
 */
export function whenItHappened(happenedAt: string | undefined, now: Date): Date {
  if (happenedAt === undefined) return now;
  const told = new Date(happenedAt);
  return told < now ? told : now;
}
