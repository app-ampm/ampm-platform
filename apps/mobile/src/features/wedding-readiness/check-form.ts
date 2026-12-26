import {
  CLOCK_TIME,
  indiaClock,
  indiaDay,
  indiaMoment,
  isIsoDate,
  type CheckCreateInput,
  type CheckUpdateRequest,
  type ReadinessCheck,
  type WeddingReadiness,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { changedEntries, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

/* What the form for a check holds and sends (TW-74). Its time is India's, as its function's is. No fetching. */

/** Nobody sees to it yet, or somebody who is not of AMPM: choices like the others. */
export const NOBODY = "nobody";
export const SOMEBODY_ELSE = "else";

export interface CheckDraft {
  readonly title: string;
  readonly isRequired: boolean;
  /** One of AMPM's by their id, `NOBODY`, or `SOMEBODY_ELSE` with a name typed in. */
  readonly owner: string;
  readonly ownerName: string;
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
    return { title: "", isRequired: true, owner: NOBODY, ownerName: "", day: "", time: "" };
  }
  const { title, isRequired, owner, dueAt } = check;
  return {
    title,
    isRequired,
    owner: owner?.userId ?? (owner ? SOMEBODY_ELSE : NOBODY),
    ownerName: owner && owner.userId === null ? owner.name : "",
    day: dueAt ? indiaDay(new Date(dueAt)) : "",
    time: dueAt ? indiaClock(dueAt) : "",
  };
}

/** Who may see to it: the wedding's people, whoever has it now, somebody else by name, or nobody yet. */
export function ownerOptions(
  people: WeddingReadiness["people"],
  check: ReadinessCheck | null,
): readonly SelectOption<string>[] {
  const now = check?.owner;
  const isGone = now?.userId && !people.some(({ id }) => id === now.userId);
  return [
    { value: NOBODY, label: "Nobody yet" },
    ...people.map(({ id, name }) => ({ value: id, label: name })),
    ...(isGone && now.userId ? [{ value: now.userId, label: now.name }] : []),
    {
      value: SOMEBODY_ELSE,
      label: "Somebody else",
      description: "The hotel, the DJ or another vendor",
    },
  ];
}

export function checkErrors(draft: CheckDraft): CheckErrors {
  const { title, owner, ownerName, day, time } = draft;
  const isTime = time.trim() === "" || CLOCK_TIME.test(time);
  return {
    title: withoutNul(title).trim() === "" ? "Say what is checked" : undefined,
    ownerName:
      owner === SOMEBODY_ELSE && withoutNul(ownerName).trim() === "" ? "Say who it is" : undefined,
    day:
      (day.trim() === "" && time.trim() !== "") || (day.trim() !== "" && !isIsoDate(day))
        ? "Choose the day"
        : undefined,
    time: isTime ? undefined : "Enter a time, such as 18:30",
  };
}

function ownerSent({ owner, ownerName }: CheckDraft): CheckCreateInput["owner"] {
  if (owner === NOBODY) return null;
  return owner === SOMEBODY_ELSE ? { name: withoutNul(ownerName).trim() } : { userId: owner };
}

const dueSent = ({ day, time }: CheckDraft): string | null =>
  day.trim() === "" ? null : indiaMoment(day, time.trim() === "" ? EVENING : time).toISOString();

/** What a new check sends, once the draft has passed its checks. */
export const checkBody = (draft: CheckDraft) => ({
  title: withoutNul(draft.title).trim(),
  isRequired: draft.isRequired,
  owner: ownerSent(draft) ?? null,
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
