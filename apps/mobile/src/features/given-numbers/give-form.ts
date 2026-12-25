import {
  dietaryPreference,
  eating,
  GIVEN_NUMBER_MOST,
  type DietaryPreference,
  type FunctionGivenNumbers,
  type GiveNumbersRequest,
  type Plates,
} from "@ampm/core";

import { FOOD_WORDS } from "@/features/guests/guests.format";
import { withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { FOOD_UNKNOWN } from "./given-numbers.format";

/* What the form for a function's numbers holds and sends (D-381). No fetching, no rendering. */

export const GIVEN_TO_MAX = 120;
const THE_HOTEL = "The hotel";

/** A field for each kind of food, for those nobody has asked, and for the small ones among the guests. */
export type NumberField = DietaryPreference | "unknown" | "children" | "infants";

const FOOD_FIELDS = [...dietaryPreference.options, "unknown"] as const;
const SMALL_FIELDS = ["children", "infants"] as const;
/** Always there: a hotel asks for them even when they are nought. */
const ALWAYS: readonly NumberField[] = ["veg", "non_veg", "jain", ...SMALL_FIELDS];

export const NUMBER_LABELS: Readonly<Record<NumberField, string>> = {
  ...FOOD_WORDS,
  // Each guest is in one of them alone, so that they add up.
  veg: "Veg, not Jain or vegan",
  unknown: FOOD_UNKNOWN,
  children: "Children among them",
  infants: "Infants among them",
};
export const GIVE_LABELS = { ...NUMBER_LABELS, givenTo: "Who you tell" } as const;
export type GiveField = keyof typeof GIVE_LABELS;
export const GIVE_ORDER: readonly GiveField[] = [...FOOD_FIELDS, ...SMALL_FIELDS, "givenTo"];

export interface GiveDraft {
  readonly numbers: Readonly<Record<NumberField, string>>;
  readonly givenTo: string;
}
export type GiveErrors = Readonly<Record<GiveField, string | undefined>>;

const dietOf = (field: (typeof FOOD_FIELDS)[number]): DietaryPreference | null =>
  field === "unknown" ? null : field;

const numberIn = (plates: Plates, field: NumberField): number =>
  field === "children" || field === "infants" ? plates[field] : eating(plates, dietOf(field));

/** Every field with what this says of it, in the order of the form. */
const forEach = <Value>(say: (field: NumberField) => Value): Record<NumberField, Value> =>
  Object.fromEntries(
    [...FOOD_FIELDS, ...SMALL_FIELDS].map((field) => [field, say(field)]),
  ) as Record<NumberField, Value>;

const NOBODY: Plates = { guests: 0, diets: [], children: 0, infants: 0 };

/** The guests as they answered by now, for the team to change to what was agreed; nobody for a function that is off. */
export function draftToGive(fn: FunctionGivenNumbers | null): GiveDraft {
  return {
    numbers: forEach((field) => String(numberIn(fn?.now ?? NOBODY, field))),
    givenTo: fn?.given[0]?.givenTo ?? THE_HOTEL,
  };
}

/** The fields somebody is asked for: a food nobody eats, or ate when numbers were given last, is left out. */
export const fieldsFor = ({
  now,
  given,
}: Pick<FunctionGivenNumbers, "now" | "given">): readonly NumberField[] =>
  [...FOOD_FIELDS, ...SMALL_FIELDS].filter(
    (field) =>
      ALWAYS.includes(field) ||
      [now, given[0]?.plates].some((plates) => plates && numberIn(plates, field) > 0),
  );

/** What was typed as a number: an empty field is nought, and what is no whole number is null. */
function typed(text: string): number | null {
  const value = text.trim() === "" ? 0 : /^\d+$/.test(text.trim()) ? Number(text) : NaN;
  return value <= GIVEN_NUMBER_MOST ? value : null;
}

/** All the guests by what they eat, as far as the fields hold numbers. */
export const guestsIn = ({ numbers }: GiveDraft): number =>
  FOOD_FIELDS.reduce((sum, field) => sum + (typed(numbers[field]) ?? 0), 0);

export function checkNumbers(draft: GiveDraft): GiveErrors {
  const errors = forEach((field) =>
    typed(draft.numbers[field]) === null ? "Write a whole number" : undefined,
  );
  const small = SMALL_FIELDS.reduce((sum, field) => sum + (typed(draft.numbers[field]) ?? 0), 0);
  const isTooMany = small > guestsIn(draft) ? "More than the guests in all" : undefined;
  return {
    ...errors,
    children: errors.children ?? isTooMany,
    givenTo: draft.givenTo.trim() === "" ? "Say who you tell" : undefined,
  };
}

/** What the server is sent. `after` is the last numbers the person saw. */
export function giveBody(
  { id: functionId, given }: Pick<FunctionGivenNumbers, "id" | "given">,
  { numbers, givenTo }: GiveDraft,
): GiveNumbersRequest {
  return {
    functionId,
    givenTo: withoutNul(givenTo).trim(),
    diets: FOOD_FIELDS.map((field) => ({
      diet: dietOf(field),
      guests: typed(numbers[field]) ?? 0,
    })).filter(({ guests }) => guests > 0),
    children: typed(numbers.children) ?? 0,
    infants: typed(numbers.infants) ?? 0,
    after: given[0]?.id ?? null,
  };
}
