/**
 * When something a phone tells of really happened (D-401): its own word for it, for a phone without a signal tells
 * later, and never a moment that has not come yet, for a phone's clock may run ahead. Nor one before `madeAt`, when what
 * it is about was written down: nothing was done to it before then.
 *
 * @example
 * whenItHappened("2027-02-13T14:05:00.000Z", now, row.createdAt); // that moment, or `now` when it lies ahead
 */
export function whenItHappened(happenedAt: string | undefined, now: Date, madeAt?: Date): Date {
  if (happenedAt === undefined) return now;
  const told = new Date(happenedAt);
  if (told >= now) return now;
  return madeAt !== undefined && told < madeAt ? madeAt : told;
}

/** Two clocks that differ by less than this are taken for the same, and so is a request that was long on its way. */
const CLOCK_SLACK_MS = 2 * 60_000;

/** No phone keeps what somebody did for longer than this before it sends it. */
const LONGEST_KEPT_MS = 366 * 24 * 60 * 60_000;

/**
 * A moment by a phone's clock, by the server's (D-413): a phone that is an hour ahead when it sends was so when somebody
 * pressed, too. A moment that can't be, still to come or longer ago than any phone keeps a change, is now: when AMPM
 * heard of it is all that is known of such a change.
 *
 * @example
 * byOurClock("2027-02-13T15:05:00.000Z", "2027-02-13T16:00:00.000Z", now); // 14:05 when it is 15:00 here
 * byOurClock("9999-01-01T00:00:00.000Z", "2027-02-13T15:00:00.000Z", now); // now
 */
export function byOurClock(told: string, sentAt: string, now: Date): string {
  const ahead = Date.parse(sentAt) - now.getTime();
  const at = Date.parse(told) - (Math.abs(ahead) < CLOCK_SLACK_MS ? 0 : ahead);
  const isPossible = at <= now.getTime() && at >= now.getTime() - LONGEST_KEPT_MS;
  return (isPossible ? new Date(at) : now).toISOString();
}
