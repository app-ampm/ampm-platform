/** "Last here" is told in minutes at best, so a page with a dozen requests notes it once. */
const NOTED_EVERY_MS = 5 * 60_000;

/**
 * Whether a request of somebody's is to note that they are here: their last note is five minutes old, or there is none.
 *
 * @example
 * if (isTimeToNote(record.lastLoginAt, now)) void this.repository.touchLastLogin(record.id, now);
 */
export function isTimeToNote(lastHere: Date | null, now: Date): boolean {
  return lastHere === null || now.getTime() - lastHere.getTime() >= NOTED_EVERY_MS;
}
