import type { AttendanceStatus, GuestAnswer, Household } from "@ampm/core";

/*
 * What a household tells the team, as the sheet holds it: an answer for each guest and each function they are asked to
 * (D-359). No fetching.
 */

/** Every answer by its guest and function. */
export type Answers = Readonly<Record<string, AttendanceStatus>>;

type AnswerPlace = Pick<GuestAnswer, "guestId" | "functionId">;

export const answerKey = ({ guestId, functionId }: AnswerPlace): string =>
  `${guestId} ${functionId}`;

/** Where an answer can be given: each guest with each function they are asked to. */
const placesOf = ({ guests }: Pick<Household, "guests">): AnswerPlace[] =>
  guests.flatMap(({ id: guestId, invitedTo = [] }) =>
    invitedTo.map(({ functionId }) => ({ guestId, functionId })),
  );

/** The answers as they stand, for the sheet to open with. */
export const answersOf = ({ guests }: Pick<Household, "guests">): Answers =>
  Object.fromEntries(
    guests.flatMap(({ id: guestId, invitedTo = [] }) =>
      invitedTo.map(({ functionId, status }) => [answerKey({ guestId, functionId }), status]),
    ),
  );

/** The same answers with some of them "Coming": one guest's, or everybody's. */
export function withComing(household: Household, answers: Answers, guestId?: string): Answers {
  const theirs = placesOf(household).filter((place) => !guestId || place.guestId === guestId);
  const coming = theirs.map((place) => [answerKey(place), "attending"] as const);
  return { ...answers, ...Object.fromEntries(coming) };
}

/**
 * What to send: only the answers that differ from those the sheet opened with, so one a guest has given from their link
 * meanwhile stays as they gave it.
 */
export const answersGiven = (
  household: Household,
  opened: Answers,
  answers: Answers,
): GuestAnswer[] =>
  placesOf(household).flatMap((place) => {
    const status = answers[answerKey(place)];
    return status && status !== opened[answerKey(place)] ? [{ ...place, status }] : [];
  });
