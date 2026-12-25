import {
  HOUSEHOLD_ALLOWANCE_MAX,
  householdCreateRequest,
  householdUpdateRequest,
  type GuestSide,
  type Household,
  type HouseholdCreateInput,
  type HouseholdLanguage,
  type HouseholdUpdateInput,
} from "@ampm/core";

import { changedEntries, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { blankGuest, faultsByPath, guestRequest, type Faults, type GuestDraft } from "./guest-form";
import { peopleWords } from "./guests.format";

/*
 * What the form for a household holds, checks and sends (TW-51, D-357): the household itself and, for a new one, its
 * people. No fetching, no rendering.
 */

/** No group, or nobody in particular. */
export const NONE = "none";

export interface HouseholdDraft {
  readonly name: string;
  readonly side: GuestSide | null;
  readonly tier: string;
  readonly language: HouseholdLanguage;
  readonly invitedByContactId: string;
  /** How many people they may add by themselves, as the picker's choice. */
  readonly allowance: string;
  /** Somebody of them said yes to messages on WhatsApp. */
  readonly takesWhatsapp: boolean;
  /** What everyone in a new household is asked to; one person can be changed on the household's page. */
  readonly functionIds: readonly string[];
  /** The first is the main contact. None in the form of one that is there already. */
  readonly people: readonly GuestDraft[];
}

export const ALLOWANCES = Array.from({ length: HOUSEHOLD_ALLOWANCE_MAX + 1 }, (_, count) => ({
  value: String(count),
  label: count === 0 ? "Nobody" : peopleWords(count),
}));

/** The form as it opens: with one person to fill in, or a household as it is saved. */
export function draftFromHousehold(household: Household | null): HouseholdDraft {
  return {
    name: household?.name ?? "",
    side: household?.side ?? null,
    tier: household?.tier ?? NONE,
    language: household?.language ?? "en",
    invitedByContactId: household?.invitedBy?.id ?? NONE,
    allowance: String(household?.maxAdditionalGuests ?? 0),
    takesWhatsapp: household?.takesWhatsapp ?? false,
    functionIds: [],
    people: household ? [] : [blankGuest("0")],
  };
}

export const isDraftChanged = (draft: HouseholdDraft, opened: HouseholdDraft): boolean =>
  JSON.stringify(draft) !== JSON.stringify(opened);

/** One more person, with the family's name as they mostly share it. */
export function withPerson(draft: HouseholdDraft): Pick<HouseholdDraft, "people"> {
  const { people } = draft;
  const key = String(Math.max(...people.map((person) => Number(person.key)), 0) + 1);
  return { people: [...people, { ...blankGuest(key), lastName: people[0]?.lastName ?? "" }] };
}

export const withoutPerson = (draft: HouseholdDraft, key: string) => ({
  people: draft.people.filter((person) => person.key !== key),
});

export const withPersonChanged = (
  draft: HouseholdDraft,
  key: string,
  next: Partial<GuestDraft>,
) => ({
  people: draft.people.map((person) => (person.key === key ? { ...person, ...next } : person)),
});

/**
 * What a household is called when nobody names it: the main contact's last name, or their first.
 *
 * @example
 * nameFromPeople(draft); // "Kapoor"
 */
export function nameFromPeople({ people }: Pick<HouseholdDraft, "people">): string {
  const [main] = people;
  return main ? main.lastName.trim() || main.firstName.trim() : "";
}

const orNull = (value: string): string | null => (value === NONE ? null : value);

const requestFrom = (draft: HouseholdDraft) => ({
  name: withoutNul(draft.name).trim() || nameFromPeople(draft),
  side: draft.side,
  tier: orNull(draft.tier),
  language: draft.language,
  maxAdditionalGuests: Number(draft.allowance),
  invitedByContactId: orNull(draft.invitedByContactId),
  takesWhatsapp: draft.takesWhatsapp,
});

const wholeRequest = (draft: HouseholdDraft) => ({
  ...requestFrom(draft),
  guests: draft.people.map((person) => guestRequest({ ...person, functionIds: draft.functionIds })),
});

/** What would be wrong with sending the draft, each fault by its place; empty when it can go. */
export function checkHousehold(draft: HouseholdDraft, isNew: boolean): Faults {
  const request = requestFrom(draft);
  const checked = isNew
    ? householdCreateRequest.safeParse(wholeRequest(draft))
    : householdUpdateRequest.safeParse(request);
  if (checked.success) return {};
  const { name, ...faults } = faultsByPath(checked.error.issues);
  return {
    // A new one without a name has nobody named in it either, and that is said beside them.
    ...(name && !(isNew && request.name === "") ? { name: "Give the household a name" } : {}),
    ...faults,
    ...(request.side === null ? { side: "Choose whose side they are on" } : {}),
  };
}

/** What a new household sends, or null while the draft would be refused. */
export function householdBody(draft: HouseholdDraft): HouseholdCreateInput | null {
  const checked = householdCreateRequest.safeParse(wholeRequest(draft));
  return checked.success ? checked.data : null;
}

/** The changed part of a household; empty when nothing changed. */
export function householdChanges(
  draft: HouseholdDraft,
  opened: HouseholdDraft,
): HouseholdUpdateInput {
  const { side, ...rest } = changedEntries(requestFrom(draft), requestFrom(opened));
  return side ? { ...rest, side } : rest;
}
