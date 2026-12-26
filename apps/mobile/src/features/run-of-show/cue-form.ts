import {
  CLOCK_TIME,
  dayOfWeek,
  indiaClock,
  indiaDay,
  indiaMoment,
  momentInFunction,
  type Cue,
  type CueCreateInput,
  type CueUpdateRequest,
  type DayFunction,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import {
  draftFromHolder,
  holderNameFault,
  holderSent,
  type HolderDraft,
} from "@/features/wedding-day/holder-draft";
import { chosenVendor, NO_VENDOR } from "@/features/wedding-day/vendor-choice";

/*
 * What the form for a moment of the run of show holds and sends (TW-73, D-408). It asks for clock times alone: the day
 * follows from the function, as in its programme. No fetching.
 */

/** The function a moment is of, and the moment itself, or "new" for one more. */
export interface CueTarget {
  readonly function: DayFunction;
  readonly cue: Cue | "new";
}

export interface CueDraft extends HolderDraft {
  readonly title: string;
  readonly from: string;
  readonly until: string;
  /** The option of the vendor it stands for, or `NO_VENDOR`. */
  readonly vendor: string;
  readonly notes: string;
}

export const CUE_LABELS = {
  title: "What happens",
  from: "From",
  until: "Until",
  ownerName: "Their name",
} as const;
export type CueField = keyof typeof CUE_LABELS;
export const CUE_FIELD_ORDER = Object.keys(CUE_LABELS) as readonly CueField[];
export type CueErrors = Readonly<Record<CueField, string | undefined>>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The moment a target names; null for one more, or while its sheet is closed. */
export const cueOf = (target: CueTarget | null): Cue | null =>
  target === null || target.cue === "new" ? null : target.cue;

export function draftFromCue(target: CueTarget | null): CueDraft {
  const cue = cueOf(target);
  return {
    title: cue?.title ?? "",
    from: cue ? indiaClock(cue.startsAt) : "",
    until: cue?.endsAt ? indiaClock(cue.endsAt) : "",
    ...draftFromHolder(cue?.caller ?? null),
    vendor: cue?.vendor?.optionId ?? NO_VENDOR,
    notes: cue?.notes ?? "",
  };
}

const NOT_A_TIME = "Enter a time, such as 19:30";

export function cueErrors(draft: CueDraft): CueErrors {
  const { title, from, until } = draft;
  return {
    title: withoutNul(title).trim() === "" ? "Say what happens" : undefined,
    from: CLOCK_TIME.test(from) ? undefined : NOT_A_TIME,
    until: until.trim() === "" || CLOCK_TIME.test(until) ? undefined : NOT_A_TIME,
    ownerName: holderNameFault(draft),
  };
}

/** From and until as they are sent: one that ends by a clock before its own start ends the day after. */
function timesSent(fn: DayFunction, { from, until }: CueDraft) {
  const start = momentInFunction(fn, from);
  if (until.trim() === "") return { startsAt: start.toISOString(), endsAt: null };
  const sameDay = indiaMoment(indiaDay(start), until).getTime();
  const end = new Date(sameDay >= start.getTime() ? sameDay : sameDay + DAY_MS);
  return { startsAt: start.toISOString(), endsAt: end.toISOString() };
}

/** What a new moment sends, once the draft has passed its checks. */
export const cueBody = (
  fn: DayFunction,
  draft: CueDraft,
): Omit<CueCreateInput, "functionId" | "caller"> & Pick<CueUpdateRequest, "caller"> => ({
  title: withoutNul(draft.title).trim(),
  ...timesSent(fn, draft),
  notes: textOrNull(withoutNul(draft.notes)),
  caller: holderSent(draft),
  vendorOptionId: chosenVendor(draft.vendor),
});

/** Only what an edit changed: a moment left on another day stays there unless its time is touched. */
export function cueEdits(fn: DayFunction, draft: CueDraft, opened: CueDraft): CueUpdateRequest {
  const { caller, ...plain } = cueBody(fn, draft);
  const { caller: before, ...was } = cueBody(fn, opened);
  const isSameCaller = JSON.stringify(caller) === JSON.stringify(before);
  return { ...changedEntries(plain, was), ...(isSameCaller ? {} : { caller }) };
}

/** Which day a time falls on, where it is not the function's own: "This is on Sunday 14 February." */
export function dayNote(fn: DayFunction, from: string): string | null {
  if (!CLOCK_TIME.test(from)) return null;
  const day = indiaDay(momentInFunction(fn, from));
  return day === fn.functionDate ? null : `This is on ${dayOfWeek(day)}.`;
}
