import { indiaClock, type Cue } from "@ampm/core";

/* How far the moment that is on has come, and what follows it (ALive). Times are India's. No fetching. */

const MINUTE_MS = 60_000;
const HOUR = 60;

/**
 * How much of a moment has gone by, from 0 to 1: until it is to be over, or until what follows it begins. Null for one that
 * is still to come, and where nobody has said how long it lasts.
 *
 * @example
 * momentShare(performances, dinner, now); // 0.16
 */
export function momentShare(
  { status, startsAt, startedAt, endsAt }: Cue,
  next: Pick<Cue, "startsAt"> | undefined,
  now: Date,
): number | null {
  const until = endsAt ?? next?.startsAt;
  if (status !== "in_progress" || until === undefined) return null;
  const from = Date.parse(startedAt ?? startsAt);
  const length = Date.parse(until) - from;
  // A moment can begin after it was to be over.
  if (length <= 0) return null;
  return Math.min(Math.max((now.getTime() - from) / length, 0), 1);
}

function inWords(minutes: number): string {
  if (minutes < HOUR) return `in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  const [hours, rest] = [Math.floor(minutes / HOUR), minutes % HOUR];
  return `in ${hours} h${rest > 0 ? ` ${rest} min` : ""}`;
}

/**
 * What follows, and how long there is until then.
 *
 * @example
 * nextWords(dinner, now); // "Dinner opens at 21:00, in 38 minutes"
 */
export function nextWords({ title, startsAt }: Pick<Cue, "title" | "startsAt">, now: Date): string {
  const minutes = Math.ceil((Date.parse(startsAt) - now.getTime()) / MINUTE_MS);
  const at = `${title} at ${indiaClock(startsAt)}`;
  return minutes > 0 ? `${at}, ${inWords(minutes)}` : at;
}
