import {
  CHILD_AGE_MAX,
  guestCreateRequest,
  type DietaryPreference,
  type ErrorDetail,
  type Guest,
  type GuestAgeBand,
  type GuestCreateInput,
  type GuestUpdateInput,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

/*
 * What a form holds, checks and sends of one person (TW-51, D-357): in a sheet of their own, and as a line of a new
 * household. No fetching, no rendering.
 */

/** Nobody has asked what they eat. */
export const NOT_ASKED = "not_asked";

export interface GuestDraft {
  /** Tells the lines of a form apart; never sent. */
  readonly key: string;
  readonly salutation: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly relationToCouple: string;
  readonly ageBand: GuestAgeBand;
  readonly age: string;
  readonly phone: string;
  readonly whatsappNumber: string;
  readonly email: string;
  readonly city: string;
  readonly country: string;
  readonly dietaryPreference: DietaryPreference | typeof NOT_ASKED;
  readonly specialRequests: string;
  readonly functionIds: readonly string[];
}

export type GuestField = Exclude<keyof GuestDraft, "key">;

export const GUEST_LABELS: Readonly<Record<GuestField, string>> = {
  firstName: "First name",
  lastName: "Last name",
  salutation: "Title",
  relationToCouple: "Who they are to the couple",
  ageBand: "How old",
  age: "Age",
  phone: "Mobile",
  whatsappNumber: "WhatsApp, if another number",
  email: "Email",
  dietaryPreference: "Food",
  city: "Lives in",
  country: "Country",
  specialRequests: "What they asked for",
  functionIds: "Ask them to",
};

export const blankGuest = (key: string, functionIds: readonly string[] = []): GuestDraft => ({
  key,
  salutation: "",
  firstName: "",
  lastName: "",
  relationToCouple: "",
  ageBand: "adult",
  age: "",
  phone: "",
  whatsappNumber: "",
  email: "",
  city: "",
  country: "",
  dietaryPreference: NOT_ASKED,
  specialRequests: "",
  functionIds,
});

export function draftFromGuest(guest: Guest | null): GuestDraft {
  if (!guest) return blankGuest("new");
  return {
    key: guest.id,
    salutation: guest.salutation ?? "",
    firstName: guest.firstName,
    lastName: guest.lastName ?? "",
    relationToCouple: guest.relationToCouple ?? "",
    ageBand: guest.ageBand,
    age: guest.age === null ? "" : String(guest.age),
    phone: guest.phone ?? "",
    whatsappNumber: guest.whatsappNumber ?? "",
    email: guest.email ?? "",
    city: guest.city ?? "",
    country: guest.country ?? "",
    dietaryPreference: guest.dietaryPreference ?? NOT_ASKED,
    specialRequests: guest.specialRequests ?? "",
    functionIds: [],
  };
}

const text = (value: string): string | null => textOrNull(withoutNul(value));

/** What a new person sends. Only a child's age goes: one typed before they were made an adult stays behind. */
export function guestRequest(draft: GuestDraft) {
  const { ageBand, age, dietaryPreference } = draft;
  return {
    salutation: text(draft.salutation),
    firstName: withoutNul(draft.firstName).trim(),
    lastName: text(draft.lastName),
    relationToCouple: text(draft.relationToCouple),
    ageBand,
    age: ageBand === "child" && age.trim() !== "" ? Number(age) : null,
    phone: text(draft.phone),
    whatsappNumber: text(draft.whatsappNumber),
    email: text(draft.email),
    city: text(draft.city),
    country: text(draft.country),
    dietaryPreference: dietaryPreference === NOT_ASKED ? null : dietaryPreference,
    specialRequests: text(draft.specialRequests),
    functionIds: [...draft.functionIds],
  } satisfies GuestCreateInput;
}

export type Faults = Readonly<Record<string, string | undefined>>;

/** The words where the server's own would not help, by the last part of a fault's path. */
const PLAIN_WORDS: Faults = {
  firstName: "Give their first name",
  age: `A child’s age in years, 1 to ${CHILD_AGE_MAX}`,
};

/**
 * What is wrong with each field, by its place in what is sent: "guests.0.phone".
 *
 * @example
 * faultsByPath([{ path: ["guests", 0, "firstName"], message: "Too small" }]);
 * // { "guests.0.firstName": "Give their first name" }
 */
export function faultsByPath(
  issues: readonly { readonly path: readonly PropertyKey[]; readonly message: string }[],
): Faults {
  const faults: Record<string, string> = {};
  for (const { path, message } of issues) {
    faults[path.map(String).join(".")] ??= PLAIN_WORDS[String(path.at(-1) ?? "")] ?? message;
  }
  return faults;
}

/** The server's refusals, by the same places. */
export const refusalsByPath = (details: readonly ErrorDetail[]): Faults =>
  faultsByPath(details.map(({ path = "", message }) => ({ path: path.split("."), message })));

/** What would be wrong with sending this person, each fault by its field; empty when they can go. */
export function checkGuest(draft: GuestDraft): Faults {
  const checked = guestCreateRequest.safeParse(guestRequest(draft));
  return checked.success ? {} : faultsByPath(checked.error.issues);
}

/** The changed part of a person; empty when nothing changed. What they are asked to is changed on its own. */
export function guestChanges(draft: GuestDraft, opened: GuestDraft): GuestUpdateInput {
  const { functionIds: _next, ...next } = guestRequest(draft);
  const { functionIds: _before, ...before } = guestRequest(opened);
  const changed = changedEntries(next, before);
  // An age only stands beside the band it is of.
  return "ageBand" in changed ? { ...changed, age: next.age } : changed;
}
