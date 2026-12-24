import type { ProgrammeItem, ProgrammeItemCreateInput, ProgrammeItemUpdateInput } from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { timeErrors } from "./function-form";

/*
 * What the form for one line of a programme holds and sends (TW-35). No fetching, no rendering.
 */

export interface LineDraft {
  readonly startTime: string;
  readonly endTime: string;
  readonly title: string;
  readonly description: string;
  /** Whether the family reads it. */
  readonly isShared: boolean;
}

export const LINE_FIELD_LABELS = {
  startTime: "Starts",
  endTime: "Ends",
  title: "What happens",
} as const;
export type LineField = keyof typeof LINE_FIELD_LABELS;
export const LINE_FIELD_ORDER = Object.keys(LINE_FIELD_LABELS) as readonly LineField[];
export type LineErrors = Readonly<Record<LineField, string | undefined>>;

/** A new line is for the family, unless its writer switches that off or may not share one. */
export function draftFromLine(line: ProgrammeItem | null): LineDraft {
  return {
    startTime: line?.startTime ?? "",
    endTime: line?.endTime ?? "",
    title: line?.title ?? "",
    description: line?.description ?? "",
    isShared: line?.clientVisible ?? true,
  };
}

export function checkLine({ startTime, endTime, title }: LineDraft): LineErrors {
  const times = timeErrors(startTime, endTime);
  return {
    ...times,
    startTime: startTime.trim() === "" ? "Enter when it starts" : times.startTime,
    title: textOrNull(withoutNul(title)) === null ? "Say what happens" : undefined,
  };
}

/** What a new line sends; one whose writer may not share it leaves that to the server, which keeps it. */
export function lineBody(draft: LineDraft, canShare: boolean): ProgrammeItemCreateInput {
  return {
    startTime: draft.startTime,
    endTime: textOrNull(draft.endTime),
    title: withoutNul(draft.title).trim(),
    description: textOrNull(withoutNul(draft.description)),
    ...(canShare ? { clientVisible: draft.isShared } : {}),
  };
}

/** What an edit sends: only what changed since the sheet opened. Empty when nothing did. */
export const lineChanges = (
  draft: LineDraft,
  line: ProgrammeItem,
  canShare: boolean,
): ProgrammeItemUpdateInput =>
  changedEntries(lineBody(draft, canShare), lineBody(draftFromLine(line), canShare));
