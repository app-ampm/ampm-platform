import type { RsvpGuest, RsvpHousehold } from "@ampm/core";

import { comingOf, type RsvpDraft } from "./rsvp-draft";

export type RsvpFunction = RsvpHousehold["functions"][number];

/** Somebody's place at one function: what they answer, or null when they are not asked to it. */
export interface Place {
  readonly fn: RsvpFunction;
  readonly isComing: boolean | null;
}

/** One person of the household with a place for every function, in the order of the functions. */
export interface PersonComing {
  readonly guest: RsvpGuest;
  readonly name: string;
  readonly places: readonly Place[];
  readonly asked: number;
  readonly coming: number;
}

/**
 * The household as the page draws it: who is asked to what and what they answer. Somebody asked to nothing has
 * nothing to answer, and is left out.
 *
 * @example
 * peopleOf(household, draft.coming).map(({ name, coming, asked }) => `${name}: ${coming} of ${asked}`);
 */
export function peopleOf(
  { guests, functions }: Pick<RsvpHousehold, "guests" | "functions">,
  pressed: RsvpDraft["coming"],
): readonly PersonComing[] {
  return guests.flatMap((guest) => {
    const answers = comingOf(guest, pressed);
    if (answers.size === 0) return [];
    return {
      guest,
      name: guest.firstName,
      places: functions.map((fn) => ({ fn, isComing: answers.get(fn.id) ?? null })),
      asked: answers.size,
      coming: [...answers.values()].filter(Boolean).length,
    };
  });
}
