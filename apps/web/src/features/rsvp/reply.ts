import type { RsvpHousehold, RsvpReplyRequestInput } from "@ampm/core";

import { peopleOf, type Person } from "./people";
import type { RsvpDraft } from "./rsvp-draft";

const orNull = (text: string): string | null => text.trim() || null;

/** What somebody answers, eats and needs. Of whoever comes to nothing only the answers go: AMPM asked no more. */
function answersOf({ places, coming, food, needs }: Person) {
  const answers = places.flatMap(({ fn, isComing }) =>
    isComing === null ? [] : { functionId: fn.id, isComing },
  );
  if (coming === 0) return { answers };
  return {
    answers,
    dietaryPreference: food,
    allergiesText: orNull(needs.allergies),
    accessibilityNeeds: orNull(needs.help),
  };
}

/** "Priya Nair" as AMPM keeps a name: the first word, and the rest. */
function nameOf(name: string) {
  const [firstName = "", ...rest] = name.trim().split(/\s+/u);
  return { firstName, lastName: orNull(rest.join(" ")) };
}

/**
 * The reply as it is sent (`POST /rsvp/reply`): everybody who is asked to something, and whom they bring.
 *
 * @example
 * send.mutate({ sessionToken, body: replyOf(household, draft, { sendId, noticeVersion }) });
 */
export function replyOf(
  household: Pick<RsvpHousehold, "guests" | "functions">,
  draft: RsvpDraft,
  { sendId, noticeVersion }: Pick<RsvpReplyRequestInput, "sendId" | "noticeVersion">,
): RsvpReplyRequestInput {
  const people = peopleOf(household, draft);
  return {
    sendId,
    noticeVersion,
    guests: people
      .filter(({ isBrought }) => !isBrought)
      .map((person) => ({ id: person.id, ...answersOf(person) })),
    added: people
      .filter(({ isBrought }) => isBrought)
      .map((person) => ({
        ...nameOf(person.name),
        ageBand: person.ageBand,
        ...answersOf(person),
      })),
  };
}
