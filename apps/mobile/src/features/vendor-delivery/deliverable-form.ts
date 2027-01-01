import {
  CLOCK_TIME,
  dueFault,
  isIsoDate,
  type VendorDeliverable,
  type VendorDeliverableCreateRequest,
  type VendorDeliverableUpdateRequest,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { NONE } from "@/features/tasks/task-form";

/* What the form for one thing a vendor brings holds and sends (TW-63, D-335). No fetching, no rendering. */

/** What the sheet is opened for: one to change, or a new one. */
export type DeliverableTarget = VendorDeliverable | "new";

export interface DeliverableDraft {
  readonly title: string;
  /** `NONE` for one that is for no one function. */
  readonly functionId: string;
  readonly day: string;
  readonly time: string;
  readonly notes: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const DELIVERABLE_LABELS = {
  title: "What they bring",
  day: "Due",
  time: "Time",
} as const;
export type DeliverableField = keyof typeof DELIVERABLE_LABELS;
export const DELIVERABLE_FIELD_ORDER: readonly DeliverableField[] = ["title", "day", "time"];
export type DeliverableErrors = Readonly<Record<DeliverableField, string | undefined>>;

/** What the sheet opens on, and the function the vendor is for: a new one is for the same, as most are. */
export interface DeliverableSource {
  readonly target: DeliverableTarget;
  readonly functionId: string | null;
}

export function draftFromDeliverable({ target, functionId }: DeliverableSource): DeliverableDraft {
  if (target === "new") {
    return { title: "", functionId: functionId ?? NONE, day: "", time: "", notes: "" };
  }
  return {
    title: target.title,
    functionId: target.function?.id ?? NONE,
    day: target.dueDate ?? "",
    time: target.dueTime ?? "",
    notes: target.notes ?? "",
  };
}

function dayError({ day, time }: DeliverableDraft): string | undefined {
  if (day.trim() === "") return dueFault(null, textOrNull(time))?.message;
  return isIsoDate(day) ? undefined : "Enter a whole date, like 12 February 2027";
}

/** What is wrong with a draft. A day that has gone is fine: it may be written down after it came. */
export const checkDeliverable = (draft: DeliverableDraft): DeliverableErrors => ({
  title: textOrNull(withoutNul(draft.title)) === null ? "Say what they bring" : undefined,
  day: dayError(draft),
  time:
    draft.time.trim() === "" || CLOCK_TIME.test(draft.time)
      ? undefined
      : "Enter a time, such as 19:30",
});

/** What a new one sends, once the draft has passed its checks: blanks as nothing. */
export const deliverableBody = (draft: DeliverableDraft): VendorDeliverableCreateRequest => ({
  title: withoutNul(draft.title).trim(),
  functionId: draft.functionId === NONE ? null : draft.functionId,
  dueDate: textOrNull(draft.day),
  dueTime: textOrNull(draft.time),
  notes: textOrNull(withoutNul(draft.notes)),
});

/** What an edit sends: only what changed since the sheet opened. */
export const deliverableChanges = (
  draft: DeliverableDraft,
  opened: DeliverableDraft,
): VendorDeliverableUpdateRequest =>
  changedEntries(deliverableBody(draft), deliverableBody(opened));
