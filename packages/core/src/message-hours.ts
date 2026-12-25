/*
 * When a wedding's guests may be written to (D-372): from nine in the morning until nine at night in India, whoever or
 * whatever sends. A message asked for in between waits for the morning.
 */

/** Hours on India's clock: from the first, and until the second. */
export const GUEST_MESSAGE_HOURS = { from: 9, until: 21 } as const;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
/** India is five and a half hours ahead of UTC all year. */
const INDIA_OFFSET_MS = 5.5 * HOUR_MS;

/** How far into its day in India a moment is. */
const intoTheDay = (moment: Date): number => (moment.getTime() + INDIA_OFFSET_MS) % DAY_MS;

/**
 * Whether guests are left alone at this moment.
 *
 * @example
 * isQuietTime(new Date("2026-12-25T15:30:00.000Z")); // true: 21:00 in India
 */
export function isQuietTime(moment: Date): boolean {
  const at = intoTheDay(moment);
  return at < GUEST_MESSAGE_HOURS.from * HOUR_MS || at >= GUEST_MESSAGE_HOURS.until * HOUR_MS;
}

/**
 * The moment itself, or the next nine in the morning when guests are left alone at it.
 *
 * @example
 * nextMessageTime(new Date("2026-12-25T18:00:00.000Z")); // 2026-12-26T03:30:00.000Z, 9:00 in India
 */
export function nextMessageTime(moment: Date): Date {
  if (!isQuietTime(moment)) return moment;
  const at = intoTheDay(moment);
  const opens = GUEST_MESSAGE_HOURS.from * HOUR_MS;
  return new Date(moment.getTime() - at + opens + (at < opens ? 0 : DAY_MS));
}
