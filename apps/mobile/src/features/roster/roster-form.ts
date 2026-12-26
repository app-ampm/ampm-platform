import {
  CLOCK_TIME,
  endsNextDay,
  indiaClock,
  indiaDay,
  indiaMoment,
  ON_SITE_ROLE_WORDS,
  onSiteRole,
  type DayFunction,
  type DayPerson,
  type OnSiteRole,
  type Shift,
  type ShiftCreateInput,
  type ShiftUpdateRequest,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

/*
 * What the form for a shift holds and sends (TW-72, D-410). Its day is asked, since the setting up is often the day before
 * the function; one that ends by an earlier clock than it starts ends the next morning. No fetching.
 */

/** The value for a shift at no function, such as the desk for guests. */
export const NO_FUNCTION = "none";

/** The shift a sheet changes, or what a new one starts from. */
export interface ShiftTarget {
  readonly shift: Shift | "new";
  readonly userId?: string | undefined;
  readonly function?: DayFunction | null | undefined;
}

export interface ShiftDraft {
  readonly userId: string;
  /** A function's id, or `NO_FUNCTION`. */
  readonly place: string;
  readonly role: OnSiteRole;
  readonly day: string;
  readonly from: string;
  readonly until: string;
  readonly notes: string;
}

export const SHIFT_LABELS = {
  userId: "Who",
  day: "Day",
  from: "From",
  until: "Until",
} as const;
export type ShiftField = keyof typeof SHIFT_LABELS;
export const SHIFT_FIELD_ORDER = Object.keys(SHIFT_LABELS) as readonly ShiftField[];
export type ShiftErrors = Readonly<Record<ShiftField, string | undefined>>;

const DAY_MS = 24 * 60 * 60 * 1000;

/** The shift a target names; null for a new one, or while its sheet is closed. */
export const shiftOf = (target: ShiftTarget | null): Shift | null =>
  target === null || target.shift === "new" ? null : target.shift;

export function draftFromShift(target: ShiftTarget | null): ShiftDraft {
  const shift = shiftOf(target);
  if (shift) {
    return {
      userId: shift.person.id,
      place: shift.functionId ?? NO_FUNCTION,
      role: shift.role,
      day: indiaDay(new Date(shift.startsAt)),
      from: indiaClock(shift.startsAt),
      until: indiaClock(shift.endsAt),
      notes: shift.notes ?? "",
    };
  }
  return {
    userId: target?.userId ?? "",
    place: target?.function?.id ?? NO_FUNCTION,
    role: "floater",
    day: target?.function?.functionDate ?? "",
    from: "",
    until: "",
    notes: "",
  };
}

const NOT_A_TIME = "Enter a time, such as 16:00";

export function shiftErrors({ userId, day, from, until }: ShiftDraft): ShiftErrors {
  const isSame = CLOCK_TIME.test(until) && until === from;
  return {
    userId: userId === "" ? "Choose who it is" : undefined,
    day: day === "" ? "Choose the day" : undefined,
    from: CLOCK_TIME.test(from) ? undefined : NOT_A_TIME,
    until: isSame ? "It ends when it starts" : CLOCK_TIME.test(until) ? undefined : NOT_A_TIME,
  };
}

/** Whether the times go past midnight, which the form says under them. */
export const isPastMidnight = ({ from, until }: ShiftDraft): boolean =>
  CLOCK_TIME.test(from) && CLOCK_TIME.test(until) && from !== until && endsNextDay(from, until);

/** What a shift sends, once the draft has passed its checks. */
export function shiftBody(draft: ShiftDraft): ShiftCreateInput {
  const start = indiaMoment(draft.day, draft.from);
  const end = indiaMoment(draft.day, draft.until);
  const next = isPastMidnight(draft) ? DAY_MS : 0;
  return {
    userId: draft.userId,
    functionId: draft.place === NO_FUNCTION ? null : draft.place,
    role: draft.role,
    startsAt: start.toISOString(),
    endsAt: new Date(end.getTime() + next).toISOString(),
    notes: textOrNull(withoutNul(draft.notes)),
  };
}

/** Only what an edit changed. */
export const shiftEdits = (draft: ShiftDraft, opened: ShiftDraft): ShiftUpdateRequest =>
  changedEntries(shiftBody(draft), shiftBody(opened));

/** The shift as it is typed, for the roster to say what would be wrong with it. */
export function typedShift(
  draft: ShiftDraft,
  shift: Shift | null,
  people: readonly DayPerson[],
): Shift {
  const { userId, ...terms } = shiftBody(draft);
  const name = people.find(({ id }) => id === userId)?.name ?? shift?.person.name ?? "";
  return {
    ...terms,
    notes: terms.notes ?? null,
    id: shift?.id ?? "typed",
    person: { id: userId, name },
    status: "planned",
    isToTell: true,
    onDutyAt: null,
    offDutyAt: null,
    version: shift?.version ?? 1,
  };
}

/** Who may be put on it: the wedding's people, and whoever has it though they are off the wedding by now. */
export function personOptions(
  people: readonly DayPerson[],
  shift: Shift | null,
): readonly SelectOption<string>[] {
  const now = shift?.person;
  const isGone = now !== undefined && !people.some(({ id }) => id === now.id);
  return [
    ...people.map(({ id, name }) => ({ value: id, label: name })),
    ...(isGone
      ? [{ value: now.id, label: now.name, description: "Isn’t on the wedding any more" }]
      : []),
  ];
}

export const placeOptions = (
  functions: readonly DayFunction[],
): readonly SelectOption<string>[] => [
  ...functions.map(({ id, name }) => ({ value: id, label: name })),
  { value: NO_FUNCTION, label: "At no function", description: "Such as the desk for guests" },
];

export const ROLE_OPTIONS: readonly SelectOption<OnSiteRole>[] = onSiteRole.options.map(
  (value) => ({ value, label: ON_SITE_ROLE_WORDS[value] }),
);
