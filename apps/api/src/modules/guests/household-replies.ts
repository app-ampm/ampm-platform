import type { GuestAnswer, HouseholdReply } from "@ampm/core";

/** One guest's place at a function that still stands, and the answer it has now. */
export interface AnswerPlace extends GuestAnswer {
  readonly id: string;
}

/** The answers a household gave, as they are kept: ids alone. */
export interface KeptReply {
  readonly answers: readonly GuestAnswer[];
}

const keyOf = ({ guestId, functionId }: Pick<GuestAnswer, "guestId" | "functionId">): string =>
  `${guestId} ${functionId}`;

/**
 * The answers sent that nobody has a place for, by where they stand in the request: somebody of another household, taken
 * off the list, or not asked to that function.
 */
export function withoutPlace(
  answers: readonly GuestAnswer[],
  places: readonly AnswerPlace[],
): number[] {
  const known = new Set(places.map(keyOf));
  return answers.flatMap((answer, at) => (known.has(keyOf(answer)) ? [] : [at]));
}

/** The places whose answer changes, each with its new one; one that says what stands already is left as it is. */
export function answersToChange(
  answers: readonly GuestAnswer[],
  places: readonly AnswerPlace[],
): AnswerPlace[] {
  const told = new Map(answers.map((answer) => [keyOf(answer), answer.status]));
  return places.flatMap((place) => {
    const status = told.get(keyOf(place));
    return status === undefined || status === place.status ? [] : [{ ...place, status }];
  });
}

/**
 * How many people a reply was about, and how many of them come to something.
 *
 * @example
 * peopleOf([{ guestId: "asha", functionId: "haldi", status: "attending" }]); // { people: 1, coming: 1 }
 */
export function peopleOf(
  answers: readonly GuestAnswer[],
): Pick<HouseholdReply, "people" | "coming"> {
  const coming = answers.filter(({ status }) => status === "attending");
  const count = (some: readonly GuestAnswer[]) => new Set(some.map(({ guestId }) => guestId)).size;
  return { people: count(answers), coming: count(coming) };
}
