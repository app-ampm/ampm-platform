import { indiaClock, type Cue, type CueStatus, type DayFunction, type LiveSheet } from "@ampm/core";

/* The words of a run of show while its function goes on (Team-Live, D-420). Times are India's. No fetching. */

const HOUR = 60;

/** Whether it goes on now: it has begun, and nobody has said that it is over. */
export const isGoingOn = ({ wentLiveAt, endedAt }: DayFunction): boolean =>
  wentLiveAt !== null && endedAt === null;

/**
 * How the evening keeps to its plan.
 *
 * @example
 * lateWords(70); // "1 h 10 min late"
 */
export function lateWords(minutes: number): string {
  if (minutes === 0) return "On time";
  const [hours, rest] = [Math.floor(minutes / HOUR), minutes % HOUR];
  const said = [hours > 0 ? `${hours} h` : null, rest > 0 ? `${rest} min` : null];
  return `${said.filter(Boolean).join(" ")} late`;
}

/** When the moment is, by its plan or since it began: "Planned 19:40", "Since 21:02, until 21:45". */
export function whenWords({ status, startsAt, startedAt, endsAt }: Cue): string {
  const from =
    status === "in_progress"
      ? `Since ${indiaClock(startedAt ?? startsAt)}`
      : `Planned ${indiaClock(startsAt)}`;
  return endsAt ? `${from}, until ${indiaClock(endsAt)}` : from;
}

/** How far the sheet is: "2 done, 5 to come". */
export function countLine(cues: readonly Pick<Cue, "status">[]): string {
  const count = (status: CueStatus): number => cues.filter((cue) => cue.status === status).length;
  const said = [
    [count("done"), "done"],
    [count("in_progress"), "on now"],
    [count("skipped"), "skipped"],
    [count("pending"), "to come"],
  ] as const;
  return said
    .filter(([many]) => many > 0)
    .map(([many, word]) => `${many} ${word}`)
    .join(", ");
}

/** What is said over the moment that is seen to. */
export const nowWord = ({ isNow }: Pick<LiveSheet, "isNow">): string => (isNow ? "Now" : "Next");
