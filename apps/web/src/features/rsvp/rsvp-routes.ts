import type { RsvpWedding } from "@ampm/core";

/* The guest pages' addresses and their places among the steps (GR-01 to GR-07). */

export const RSVP_ROUTES = {
  welcome: "/rsvp",
  household: "/rsvp/household",
  coming: "/rsvp/coming",
  meals: "/rsvp/meals",
  travel: "/rsvp/travel",
  check: "/rsvp/check",
  done: "/rsvp/done",
  identity: "/rsvp/identity",
  ask: "/rsvp/ask",
} as const;

/** The steps between the welcome and the thank you. */
const STEPS = ["household", "coming", "meals", "travel", "check"] as const;
export type RsvpStep = (typeof STEPS)[number];

/** Whether the pages have the step for the journey and the room: only where the wedding asks (GR-05). */
export const hasTravelStep = (wedding: Pick<RsvpWedding, "asksTravel" | "asksRooms">): boolean =>
  wedding.asksTravel || wedding.asksRooms;

/**
 * A page's place among the steps, from the welcome to the thank you.
 *
 * @example
 * stepPlace("check", wedding); // { step: 6, of: 7 }, or { step: 5, of: 6 } where it asks nothing of the journey
 */
export function stepPlace(
  name: RsvpStep,
  wedding: Pick<RsvpWedding, "asksTravel" | "asksRooms">,
): { readonly step: number; readonly of: number } {
  const steps = STEPS.filter((one) => one !== "travel" || hasTravelStep(wedding));
  return { step: steps.indexOf(name) + 2, of: steps.length + 2 };
}
