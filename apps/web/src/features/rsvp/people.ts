import type { DietaryPreference, GuestAgeBand, RsvpHousehold } from "@ampm/core";

import { NO_NEEDS, type Needs, type RsvpDraft } from "./rsvp-draft";

export type RsvpFunction = RsvpHousehold["functions"][number];

/** Somebody's place at one function: what they answer, or null when they are not asked to it. */
export interface Place {
  readonly fn: RsvpFunction;
  readonly isComing: boolean | null;
}

/** One person of the household as the reply has them so far, with a place for every function, in their order. */
export interface Person {
  /** The guest's id, or the page's own for somebody the household brings. */
  readonly id: string;
  readonly name: string;
  readonly ageBand: GuestAgeBand;
  readonly isBrought: boolean;
  readonly places: readonly Place[];
  readonly asked: number;
  readonly coming: number;
  /** What they eat; null until somebody says. */
  readonly food: DietaryPreference | null;
  /** What was written here for the hospitality team. What AMPM knew before is not on the page. */
  readonly needs: Needs;
}

interface Known {
  readonly id: string;
  readonly name: string;
  readonly ageBand: GuestAgeBand;
  readonly isBrought: boolean;
  readonly food: DietaryPreference | null;
  /** By function they are asked to: what AMPM was told, or null. */
  readonly answers: ReadonlyMap<string, boolean | null>;
}

function personOf(
  { answers, food, ...known }: Known,
  functions: readonly RsvpFunction[],
  draft: Pick<RsvpDraft, "coming" | "food" | "needs">,
): Person {
  const pressed = draft.coming[known.id];
  const places = functions.map((fn) => {
    const told = answers.get(fn.id);
    return { fn, isComing: told === undefined ? null : (pressed?.[fn.id] ?? told ?? true) };
  });
  return {
    ...known,
    places,
    asked: answers.size,
    coming: places.filter(({ isComing }) => isComing).length,
    food: draft.food[known.id] ?? food,
    needs: draft.needs[known.id] ?? NO_NEEDS,
  };
}

/**
 * The household as its reply stands: what was pressed here, else what AMPM knows already, else yes. Whoever opens an
 * invitation mostly comes, so the pages start with everybody coming and take people off (Rsvp-3-Coming); the check
 * before it is sent shows every answer again. Somebody asked to nothing has nothing to answer, and is left out;
 * whoever the household brings is asked to whatever it is asked to.
 *
 * @example
 * peopleOf(household, draft).map(({ name, coming, asked }) => `${name}: ${coming} of ${asked}`);
 */
export function peopleOf(
  { guests, functions }: Pick<RsvpHousehold, "guests" | "functions">,
  draft: Pick<RsvpDraft, "coming" | "food" | "needs" | "brought">,
): readonly Person[] {
  const own = guests.map(
    ({ id, firstName: name, ageBand, dietaryPreference: food, answers }): Known => ({
      ...{ id, name, ageBand, food, isBrought: false },
      answers: new Map(answers.map(({ functionId, isComing }) => [functionId, isComing])),
    }),
  );
  const everything = new Map(functions.map((fn) => [fn.id, null]));
  const more = draft.brought.map((one): Known => ({
    ...one,
    isBrought: true,
    food: null,
    answers: everything,
  }));
  return [...own, ...more]
    .filter(({ answers }) => answers.size > 0)
    .map((known) => personOf(known, functions, draft));
}

/** Whoever comes to anything, and so eats. */
export const comersOf = (people: readonly Person[]): readonly Person[] =>
  people.filter(({ coming }) => coming > 0);

/** Whoever comes and hasn't said what they eat, which a reply needs. */
export const unfedOf = (people: readonly Person[]): readonly Person[] =>
  comersOf(people).filter(({ food }) => food === null);
