import type { CueStatus, SentCue } from "./schemas/run-of-show";

/*
 * What is worked out from a run of show, on the server and on a phone alike (D-407): what is new since the crew's
 * version, and which moments run into one another.
 */

/** A cue in any of its shapes: as it was sent, or as it stands on the sheet. */
type AnyCue = SentCue;

export type CueChange =
  | { readonly kind: "added" | "gone"; readonly id: string; readonly title: string }
  /** It starts at another time. */
  | {
      readonly kind: "moved";
      readonly id: string;
      readonly title: string;
      readonly was: string;
      readonly now: string;
    }
  /** Its words, its end, who calls it or its vendor. */
  | { readonly kind: "changed"; readonly id: string; readonly title: string };

/** What of a cue the crew reads besides when it starts. */
const readOf = ({ title, endsAt, notes, caller, vendor }: AnyCue): string =>
  JSON.stringify([title, endsAt && Date.parse(endsAt), notes, caller?.name, vendor?.optionId]);

const isSameMoment = (one: string, other: string): boolean => Date.parse(one) === Date.parse(other);

/**
 * What is new on the sheet since a version of it: the cues of the sheet first, in its order, then those that went.
 *
 * @example
 * cueChanges(sent.cues, sheet); // [{ kind: "moved", title: "Doors open", was: "…T13:15…", now: "…T13:00…" }]
 */
export function cueChanges(sent: readonly AnyCue[], sheet: readonly AnyCue[]): CueChange[] {
  const before = new Map(sent.map((cue) => [cue.id, cue]));
  const kept = new Set(sheet.map(({ id }) => id));
  const changed = sheet.flatMap((cue): CueChange[] => {
    const { id, title, startsAt } = cue;
    const was = before.get(id);
    if (!was) return [{ kind: "added", id, title }];
    if (!isSameMoment(was.startsAt, startsAt)) {
      return [{ kind: "moved", id, title, was: was.startsAt, now: startsAt }];
    }
    return readOf(was) === readOf(cue) ? [] : [{ kind: "changed", id, title }];
  });
  const gone = sent
    .filter(({ id }) => !kept.has(id))
    .map(({ id, title }): CueChange => ({ kind: "gone", id, title }));
  return [...changed, ...gone];
}

/** Two cues that are on at once, and from when to when. */
export interface CueOverlap<Item extends AnyCue> {
  readonly first: Item;
  /** The one that starts while the first is on. */
  readonly second: Item;
  readonly from: string;
  readonly until: string;
}

/**
 * The cues that start while another is still on, as far as anybody wrote when it ends. One that says no end is a moment.
 *
 * @example
 * cueOverlaps(sheet); // [{ first: dinner, second: photos, from: "…T15:30…", until: "…T15:45…" }]
 */
export function cueOverlaps<Item extends AnyCue>(sheet: readonly Item[]): CueOverlap<Item>[] {
  return sheet.flatMap((cue, index) => {
    const { endsAt } = cue;
    if (endsAt === null) return [];
    const until = Date.parse(endsAt);
    return sheet
      .slice(index + 1)
      .filter(({ startsAt }) => Date.parse(startsAt) < until)
      .map((next): CueOverlap<Item> => {
        const isInside = next.endsAt !== null && Date.parse(next.endsAt) < until;
        return {
          first: cue,
          second: next,
          from: next.startsAt,
          until: isInside && next.endsAt !== null ? next.endsAt : endsAt,
        };
      });
  });
}

/** When a cue began and when it was over, as far as anybody said, in whatever the caller writes a moment in. */
export interface CueTimes<Moment> {
  readonly startedAt: Moment | null;
  readonly endedAt: Moment | null;
}

/**
 * When a cue began and was over once it is moved: one that starts isn't over, one that turns out not to be over keeps the
 * time it began, and one that was skipped before it began, or that is back to come, has neither.
 *
 * @example
 * cueTimesAfter({ startedAt: null }, "in_progress", now); // { startedAt: now, endedAt: null }
 */
export function cueTimesAfter<Moment>(
  { startedAt }: Pick<CueTimes<Moment>, "startedAt">,
  to: CueStatus,
  when: Moment,
): CueTimes<Moment> {
  if (to === "in_progress") return { startedAt: startedAt ?? when, endedAt: null };
  const isBack = to === "pending" || (to === "skipped" && startedAt === null);
  return isBack ? { startedAt: null, endedAt: null } : { startedAt, endedAt: when };
}
