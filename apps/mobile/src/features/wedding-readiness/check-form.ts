import {
  CLOCK_TIME,
  indiaClock,
  indiaDay,
  indiaMoment,
  isIsoDate,
  type CheckUpdateRequest,
  type ReadinessCheck,
} from "@ampm/core";

import { changedEntries, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import {
  draftFromHolder,
  holderNameFault,
  holderSent,
  type HolderDraft,
} from "@/features/wedding-day/holder-draft";

/* What the form for a check holds and sends (TW-74). Its time is India's, as its function's is. No fetching. */

export interface CheckDraft extends HolderDraft {
  readonly title: string;
  readonly isRequired: boolean;
  readonly day: string;
  readonly time: string;
}

export const CHECK_LABELS = {
  title: "What is checked",
  ownerName: "Their name",
  day: "Ready by",
  time: "Time",
} as const;
export type CheckField = keyof typeof CHECK_LABELS;
export const CHECK_FIELD_ORDER = Object.keys(CHECK_LABELS) as readonly CheckField[];
export type CheckErrors = Readonly<Record<CheckField, string | undefined>>;

/** The time a day is meant by when nobody types one: the end of the working day. */
const EVENING = "18:00";

export function draftFromCheck(check: ReadinessCheck | null): CheckDraft {
  if (!check) {
    return { title: "", isRequired: true, ...draftFromHolder(null), day: "", time: "" };
  }
  const { title, isRequired, owner, dueAt } = check;
  return {
    title,
    isRequired,
    ...draftFromHolder(owner),
    day: dueAt ? indiaDay(new Date(dueAt)) : "",
    time: dueAt ? indiaClock(dueAt) : "",
  };
}

export function checkErrors(draft: CheckDraft): CheckErrors {
  const { title, day, time } = draft;
  const isTime = time.trim() === "" || CLOCK_TIME.test(time);
  return {
    title: withoutNul(title).trim() === "" ? "Say what is checked" : undefined,
    ownerName: holderNameFault(draft),
    day:
      (day.trim() === "" && time.trim() !== "") || (day.trim() !== "" && !isIsoDate(day))
        ? "Choose the day"
        : undefined,
    time: isTime ? undefined : "Enter a time, such as 18:30",
  };
}

const dueSent = ({ day, time }: CheckDraft): string | null =>
  day.trim() === "" ? null : indiaMoment(day, time.trim() === "" ? EVENING : time).toISOString();

/** What a new check sends, once the draft has passed its checks. */
export const checkBody = (draft: CheckDraft) => ({
  title: withoutNul(draft.title).trim(),
  isRequired: draft.isRequired,
  owner: holderSent(draft),
  dueAt: dueSent(draft),
});

/** Only what an edit changed: a check counted from its function keeps moving with it unless its time is touched. */
export function checkChanges(draft: CheckDraft, opened: CheckDraft): CheckUpdateRequest {
  const next = checkBody(draft);
  const before = checkBody(opened);
  const { owner, ...plain } = next;
  const isSameOwner = JSON.stringify(owner) === JSON.stringify(before.owner);
  return {
    ...changedEntries(plain, before),
    ...(isSameOwner ? {} : { owner }),
  };
}
