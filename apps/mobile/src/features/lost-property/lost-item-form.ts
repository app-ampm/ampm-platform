import {
  indiaDay,
  type DayFunction,
  type LostItem,
  type LostItemAddRequest,
  type LostItemOwnerSent,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { chosenFunction, functionToday, NO_FUNCTION } from "@/features/wedding-day/place-choice";

/* What the forms about something that was found hold and send (TW-45, D-425). No fetching. */

export interface LostItemDraft {
  readonly what: string;
  readonly place: string;
  readonly functionId: string;
  readonly foundOn: string;
  readonly keptAt: string;
}

export const LABELS = {
  what: "What is it?",
  place: "Where was it?",
  foundOn: "Found on",
} as const;
export type LostField = keyof typeof LABELS;
export const FIELD_ORDER = Object.keys(LABELS) as readonly LostField[];
export type LostErrors = Readonly<Record<LostField, string | undefined>>;

/** What a sheet starts from: what is changed, or the wedding's functions for something new. */
export interface LostItemSource {
  readonly item: LostItem | null;
  readonly functions: readonly DayFunction[];
}

/** Something new was found today, at the function that is on. */
export function draftFrom(source: LostItemSource | null): LostItemDraft {
  const { item = null, functions = [] } = source ?? {};
  const now = new Date();
  const at = item ? item.functionId : functionToday(functions, now)?.id;
  return {
    what: item?.what ?? "",
    place: item?.place ?? "",
    functionId: at ?? NO_FUNCTION,
    foundOn: item?.foundOn ?? indiaDay(now),
    keptAt: item?.keptAt ?? "",
  };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function dayFault(foundOn: string, today: string): string | undefined {
  if (!DAY.test(foundOn)) return "Choose the day it was found";
  return foundOn > today ? "That day is still to come" : undefined;
}

export const errorsOf = ({ what, place, foundOn }: LostItemDraft, today: string): LostErrors => ({
  what: textOrNull(withoutNul(what)) === null ? "Say what it is" : undefined,
  place: textOrNull(withoutNul(place)) === null ? "Say where it was found" : undefined,
  foundOn: dayFault(foundOn, today),
});

/** What is sent, once the draft has passed its checks. */
export const bodyOf = (draft: LostItemDraft): LostItemAddRequest => ({
  what: withoutNul(draft.what).trim(),
  place: withoutNul(draft.place).trim(),
  functionId: chosenFunction(draft.functionId),
  foundOn: draft.foundOn,
  keptAt: textOrNull(withoutNul(draft.keptAt)),
});

/** Only what was changed of it. */
export const editsOf = (draft: LostItemDraft, item: LostItem): Partial<LostItemAddRequest> =>
  changedEntries(bodyOf(draft), bodyOf(draftFrom({ item, functions: [] })));

/** Whose it is, or who took it: a guest that was pressed, else the name that was typed. */
export interface OwnerDraft {
  readonly guest: ChosenGuest | null;
  readonly name: string;
}

export interface ChosenGuest {
  readonly id: string;
  readonly name: string;
  readonly household: string;
}

/** Whoever is known already stands there to begin with. */
export function ownerDraftFrom(item: Pick<LostItem, "owner"> | null): OwnerDraft {
  const owner = item?.owner ?? null;
  if (owner?.guestId) {
    const { guestId, name, household } = owner;
    return { guest: { id: guestId, name, household: household ?? "" }, name: "" };
  }
  return { guest: null, name: owner?.name ?? "" };
}

/** As it is sent; null while nobody was named. */
export function ownerSent({ guest, name }: OwnerDraft): LostItemOwnerSent | null {
  if (guest) return { guestId: guest.id };
  const typed = textOrNull(withoutNul(name));
  return typed === null ? null : { name: typed };
}
