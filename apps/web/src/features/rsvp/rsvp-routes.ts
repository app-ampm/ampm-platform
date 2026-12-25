/* The guest pages' addresses and their places on the garland (GR-01 to GR-07). */

export const RSVP_ROUTES = {
  welcome: "/rsvp",
  household: "/rsvp/household",
  coming: "/rsvp/coming",
  meals: "/rsvp/meals",
  check: "/rsvp/check",
  done: "/rsvp/done",
  ask: "/rsvp/ask",
} as const;

/** Welcome, household, coming, meals, check and thank you; a step for the journey comes with slice 6b. */
export const RSVP_STEP_COUNT = 6;

/** A page's place among the steps. */
export const RSVP_STEPS = { household: 2, coming: 3, meals: 4, check: 5 } as const;
export type RsvpStep = (typeof RSVP_STEPS)[keyof typeof RSVP_STEPS];
