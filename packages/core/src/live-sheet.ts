import type { Cue } from "./schemas/run-of-show";

/*
 * What is now and what is next on a run of show while its function goes on (D-420), and the plan once it is moved: worked
 * out alike on the server, on a page and on a phone without a signal.
 */

const MINUTE_MS = 60_000;
/** Fewer minutes than these behind the plan are on time: nobody starts a song on the dot. */
const LATE_FROM_MINUTES = 5;

/** What the live view says of a sheet at one moment. */
export interface LiveSheet {
  /** The moment to see to; null once every one of them is over or skipped. */
  readonly current: Cue | null;
  /** Whether its time has come. One that has not is the next, and nothing is on. */
  readonly isNow: boolean;
  /** What goes on beside it, for as long as nobody says it is over. */
  readonly alsoOn: readonly Cue[];
  /** What is still to come after it. */
  readonly coming: readonly Cue[];
  readonly doneCount: number;
  /** How far behind its plan the evening is; 0 while it is on time. */
  readonly minutesLate: number;
}

const minutesPast = (iso: string, now: Date): number =>
  Math.floor((now.getTime() - Date.parse(iso)) / MINUTE_MS);

/** A moment to come is late once it should have begun, one that is on once it should have been over. */
function lateBy({ status, startsAt, endsAt }: Cue, now: Date): number {
  const due = status === "in_progress" ? endsAt : startsAt;
  const late = due === null ? 0 : minutesPast(due, now);
  return late < LATE_FROM_MINUTES ? 0 : late;
}

/**
 * What is now: the first moment whose time has come and that nobody has seen to, else what is going on, else the next to
 * come. Two that are due stand in their order, so none of them is passed over.
 *
 * @example
 * const { current, isNow, minutesLate } = liveSheet(entry.cues ?? [], new Date());
 */
export function liveSheet(cues: readonly Cue[], now: Date): LiveSheet {
  const pending = cues.filter(({ status }) => status === "pending");
  const isOn = cues.filter(({ status }) => status === "in_progress");
  const due = pending.find(({ startsAt }) => Date.parse(startsAt) <= now.getTime());
  const current = due ?? isOn.at(-1) ?? pending[0] ?? null;
  return {
    current,
    isNow: due !== undefined || current?.status === "in_progress",
    alsoOn: isOn.filter(({ id }) => id !== current?.id),
    coming: pending.filter(({ id }) => id !== current?.id),
    doneCount: cues.filter(({ status }) => status === "done").length,
    minutesLate: current === null ? 0 : lateBy(current, now),
  };
}

/**
 * The moments whose times move: every one that is still to come from that one on, or all of them, in the order of the
 * sheet.
 *
 * @example
 * cuesToShift(sheet, { fromCueId: dinner.id }).map(({ id }) => id);
 */
export function cuesToShift<Item extends Pick<Cue, "id" | "status">>(
  sheet: readonly Item[],
  { fromCueId }: { readonly fromCueId: string | null },
): Item[] {
  const from = fromCueId === null ? 0 : sheet.findIndex(({ id }) => id === fromCueId);
  return from < 0 ? [] : sheet.slice(from).filter(({ status }) => status === "pending");
}
