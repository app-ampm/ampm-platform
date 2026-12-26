const VERSION_AT = 14;

/**
 * An id a phone gives a record it makes without a signal (data.md: UUID v7): a random UUID, whose randomness is the
 * phone's own, with the time in front, so that ids sort by when they were made. Pure: whoever calls it brings both.
 *
 * @example
 * timedUuid(uuid.v4(), Date.now()); // "0192f3a0-7d3e-7b1a-9c2f-4c1f6f0a9b2e"
 */
export function timedUuid(random: string, now: number): string {
  const time = Math.max(0, Math.floor(now)).toString(16).padStart(12, "0").slice(-12);
  return `${time.slice(0, 8)}-${time.slice(8)}-7${random.slice(VERSION_AT + 1)}`;
}
