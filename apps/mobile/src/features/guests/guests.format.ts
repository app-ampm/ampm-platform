import type {
  AttendanceStatus,
  DietaryPreference,
  Guest,
  GuestCounts,
  GuestInvited,
  GuestListItem,
  GuestNeeds,
  GuestSide,
  GuestSource,
  Household,
  HouseholdLanguage,
} from "@ampm/core";
import type { Href } from "expo-router";

/* What the guest pages say, and where they lead (TW-50, TW-51, D-357). Pure words, no fetching. */

/** The team's name for the side a household is on: in a row, and as a choice. */
export const SIDE_WORDS: Readonly<
  Record<GuestSide, { readonly short: string; readonly long: string }>
> = {
  bride: { short: "Bride", long: "Bride’s side" },
  groom: { short: "Groom", long: "Groom’s side" },
  both: { short: "Both", long: "Both sides" },
  other: { short: "Other", long: "Neither side" },
};

export const FOOD_WORDS: Readonly<Record<DietaryPreference, string>> = {
  veg: "Veg",
  non_veg: "Non-veg",
  jain: "Jain",
  vegan: "Vegan",
  eggetarian: "Eggetarian",
  other: "Something else",
};

export const SOURCE_WORDS: Readonly<Record<GuestSource, string>> = {
  client_list: "The family’s list",
  ampm_entry: "Written down by us",
  self_added: "Added by a guest",
  import: "From a file",
};

export const LANGUAGE_WORDS: Readonly<Record<HouseholdLanguage, string>> = {
  en: "English",
  hi: "Hindi",
};

/** The choices of a picker, in the order the words above are written. */
export function optionsOf<Value extends string>(
  words: Readonly<Record<Value, string>>,
): { readonly value: Value; readonly label: string }[] {
  return (Object.entries(words) as [Value, string][]).map(([value, label]) => ({ value, label }));
}

export const SIDE_OPTIONS = (Object.keys(SIDE_WORDS) as GuestSide[]).map((value) => ({
  value,
  label: SIDE_WORDS[value].long,
}));

export const peopleWords = (count: number): string =>
  count === 1 ? "1 person" : `${count} people`;
export const guestsWords = (count: number): string => (count === 1 ? "1 guest" : `${count} guests`);
export const householdsWords = (count: number): string =>
  count === 1 ? "1 household" : `${count} households`;

export function guestName({
  salutation,
  firstName,
  lastName,
}: Pick<Guest, "salutation" | "firstName" | "lastName">): string {
  return [salutation, firstName, lastName].filter(Boolean).join(" ");
}

/**
 * How old a guest is, where that matters: nothing for an adult.
 *
 * @example
 * ageWords({ ageBand: "child", age: 8 }); // "Child, 8"
 */
export function ageWords({ ageBand, age }: Pick<Guest, "ageBand" | "age">): string | null {
  if (ageBand === "adult") return null;
  if (ageBand === "infant") return "Infant";
  return age === null ? "Child" : `Child, ${age}`;
}

/** What they eat, and that they are a child ("Vegetarian, Child, 8"); nothing for an adult nobody has asked. */
export function foodWords(
  guest: Pick<Guest, "dietaryPreference" | "ageBand" | "age">,
): string | null {
  const food = guest.dietaryPreference ? FOOD_WORDS[guest.dietaryPreference] : null;
  return [food, ageWords(guest)].filter(Boolean).join(", ") || null;
}

/** "Allergic to peanuts. To get about: a wheelchair"; null for whoever told AMPM of nothing. */
export const needsWords = (
  needs: Pick<GuestNeeds, "allergiesText" | "accessibilityNeeds"> | undefined,
): string | null =>
  [
    needs?.allergiesText ? `Allergic to ${needs.allergiesText}` : null,
    needs?.accessibilityNeeds ? `To get about: ${needs.accessibilityNeeds}` : null,
  ]
    .filter(Boolean)
    .join(". ") || null;

/** "Kapoor, 4 people". */
export const householdLine = ({ name, guests }: GuestListItem["household"]): string =>
  `${name}, ${peopleWords(guests)}`;

/** "Kapoor family, bride’s side". */
export const householdOnSide = ({ name, side }: GuestListItem["household"]): string =>
  `${name}, ${SIDE_WORDS[side].long.toLowerCase()}`;

/** The functions somebody is asked to: "Haldi, Sangeet"; "none yet" for nobody's. */
export const askedWords = (invitedTo: readonly GuestInvited[]): string =>
  invitedTo.length === 0 ? "No functions yet" : invitedTo.map(({ name }) => name).join(", ");

/** What a row says of a guest when it is read aloud. */
export function guestRowSummary(guest: GuestListItem, weddingName?: string): string {
  const { household, invitedTo } = guest;
  return [
    guestName(guest),
    householdLine(household),
    SIDE_WORDS[household.side].long,
    weddingName,
    foodWords(guest),
    invitedTo ? `Asked to: ${askedWords(invitedTo)}` : null,
  ]
    .filter(Boolean)
    .join(". ");
}

/** How many the list holds: "342 guests in 118 households"; undefined until they are counted. */
export const listStanding = (counts: GuestCounts | undefined): string | undefined =>
  counts && `${guestsWords(counts.guests)} in ${householdsWords(counts.households)}`;

/** How many guests are on a side, or on all of them. */
export function countOfSide(counts: GuestCounts | undefined, side: GuestSide | null) {
  if (!counts || side === null) return counts?.guests;
  return counts.sides.find((each) => each.side === side)?.guests ?? 0;
}

/** Who they are in their household, or how old: "Main contact, Groom’s cousin". */
export function guestRoleWords(guest: Guest): string | null {
  const { isPrimary, relationToCouple } = guest;
  const words = [isPrimary ? "Main contact" : null, relationToCouple, ageWords(guest)];
  return words.filter(Boolean).join(", ") || null;
}

/** Whom AMPM writes to; the first of them where nobody is marked so. */
export const mainContact = ({ guests }: Pick<Household, "guests">): Guest | undefined =>
  guests.find(({ isPrimary }) => isPrimary) ?? guests[0];

/** "Bride’s side, 4 people". */
export const householdSubtitle = ({ side, guests, tier }: Household): string =>
  [SIDE_WORDS[side].long, tier, peopleWords(guests.length)].filter(Boolean).join(", ");

/* Where the pages are. */

/** What the list's address may name beside the wedding: a function, and what was answered for it. */
export interface GuestsAddress {
  readonly functionId?: string | undefined;
  readonly attendance?: AttendanceStatus | undefined;
}

export function guestsHref(projectId?: string, address: GuestsAddress = {}): Href {
  if (!projectId) return "/guests";
  const { functionId, attendance } = address;
  const narrowed = {
    ...(functionId ? { function: functionId } : {}),
    ...(attendance ? { answer: attendance } : {}),
  };
  return { pathname: "/guests", params: { wedding: projectId, ...narrowed } };
}

export const newHouseholdHref = (projectId: string | null): Href =>
  projectId ? { pathname: "/guests/new", params: { wedding: projectId } } : "/guests/new";

export const householdHref = (projectId: string, householdId: string): Href => ({
  pathname: "/guests/[projectId]/[householdId]",
  params: { projectId, householdId },
});

export const householdEditHref = (projectId: string, householdId: string): Href => ({
  pathname: "/guests/[projectId]/[householdId]/edit",
  params: { projectId, householdId },
});

/** What someone reads at a guest page's address while the guest list is switched off. */
export const GUESTS_OFF = {
  icon: "lock",
  title: "The guest list isn’t open yet",
  description: "It shows in the menu once AMPM switches it on.",
} as const;

/** The same address, for a role that has no guests. */
export const NOT_THEIR_GUESTS = {
  icon: "lock",
  title: "Not available for your role",
  description:
    "The RSVP team, Hospitality, the Project Manager and the Super Admin work with the guests.",
} as const;

/** One that does not exist, was taken off, or is on a wedding of others: all read the same. */
export const HOUSEHOLD_NOT_FOUND = {
  title: "This household isn’t here",
  description: "It may have been taken off the list, or it isn’t on one of your weddings.",
} as const;
