import type { GuestAnswer, RsvpAddedGuest, RsvpAnswer, RsvpReplyRequest } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import type { AnswerPlace } from "../household-replies.js";

/** Somebody the household brings along, once they are on the list. */
export type BroughtGuest = RsvpAddedGuest & { readonly id: string };

interface Answered {
  readonly id: string;
  readonly answers: readonly RsvpAnswer[];
}
interface Told extends Answered {
  readonly dietaryPreference: string | null;
  readonly allergiesText: string | null;
  readonly accessibilityNeeds: string | null;
}

/** The answers of some people, one for each person and function, as they are stored. */
export const answersOf = (people: readonly Answered[]): GuestAnswer[] =>
  people.flatMap(({ id: guestId, answers }) =>
    answers.map(({ functionId, isComing }) => ({
      guestId,
      functionId,
      status: isComing ? ("attending" as const) : ("not_attending" as const),
    })),
  );

/** Whoever comes to anything. */
export const comersOf = (answers: readonly Pick<GuestAnswer, "guestId" | "status">[]): string[] => [
  ...new Set(answers.filter(({ status }) => status === "attending").map(({ guestId }) => guestId)),
];

type Place = Pick<GuestAnswer, "guestId" | "functionId">;
const keyOf = ({ guestId, functionId }: Place): string => `${guestId} ${functionId}`;

/**
 * Whether a reply answers exactly what the household is asked: every place of it, and nothing else. The team may have
 * added somebody or a function since the page was opened, and nobody then answers for what they were not shown.
 */
export function isWhole(
  { guests, added }: Pick<RsvpReplyRequest, "guests" | "added">,
  places: readonly Place[],
): boolean {
  const asked = new Set(places.map(keyOf));
  const sent = answersOf(guests);
  if (sent.length !== asked.size || !sent.every((answer) => asked.has(keyOf(answer)))) return false;
  const functions = new Set(places.map(({ functionId }) => functionId));
  return added.every(
    ({ answers }) =>
      answers.length === functions.size &&
      answers.every(({ functionId }) => functions.has(functionId)),
  );
}

/** The household's places, each with the answer that was sent for it. */
export function answeredPlaces(
  places: readonly AnswerPlace[],
  answers: readonly GuestAnswer[],
): AnswerPlace[] {
  const told = new Map(answers.map((answer) => [keyOf(answer), answer.status]));
  return places.map((place) => ({ ...place, status: told.get(keyOf(place)) ?? place.status }));
}

/** A reply as it was sent, by ids alone. */
interface KeptWebReply extends Prisma.InputJsonObject {
  readonly added: readonly string[];
  readonly needs: readonly string[];
}

/**
 * What is kept of a reply as it was sent (`rsvp_responses.payload_json`): ids alone. `added` are those the household
 * brought along, and `needs` those who told AMPM of an allergy or a need; what it is stands on the guest alone.
 */
export function keptWebReply(people: readonly Told[], added: readonly Answered[]): KeptWebReply {
  return {
    answers: answersOf(people),
    food: people.flatMap(({ id: guestId, dietaryPreference }) =>
      dietaryPreference === null ? [] : [{ guestId, dietaryPreference }],
    ),
    added: added.map(({ id }) => id),
    needs: people
      .filter(({ allergiesText, accessibilityNeeds }) => allergiesText ?? accessibilityNeeds)
      .map(({ id }) => id),
  };
}

const lineOf = (text: string): string => text.trim().toLowerCase();

/**
 * A need as it stands once a guest has written of it. What AMPM knew already stays above it: a guest who writes "nuts"
 * does not mean that the rest is no longer so. Only words that stand there already, as a line of their own, are not
 * written twice: "egg" is not said by "eggplant", nor "nut allergy" by "no nut allergy".
 *
 * @example
 * bothNeeds("Carries an EpiPen", "Peanuts"); // "Carries an EpiPen\nPeanuts"
 */
export function bothNeeds(known: string | null, told: string | null): string | null {
  if (told === null || known === null) return told ?? known;
  const isKnown = known.split("\n").some((line) => lineOf(line) === lineOf(told));
  return isKnown ? known : `${known}\n${told}`;
}
