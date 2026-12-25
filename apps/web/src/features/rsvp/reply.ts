import type { RsvpHousehold, RsvpReplyRequestInput } from "@ampm/core";

import { comersOf, peopleOf, type Person } from "./people";
import type { RsvpDraft } from "./rsvp-draft";
import { travelOf } from "./travel";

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
 * Whether the household wants messages on WhatsApp, as its page shows the tick: what they pressed, or else what AMPM
 * has. Null where the page does not ask: AMPM has no number of theirs, or nobody comes.
 */
export function whatsappOf(
  household: Pick<RsvpHousehold, "guests" | "functions" | "takesWhatsapp">,
  draft: RsvpDraft,
): boolean | null {
  if (household.takesWhatsapp === null || comersOf(peopleOf(household, draft)).length === 0) {
    return null;
  }
  return draft.takesWhatsapp ?? household.takesWhatsapp;
}

/**
 * The reply as it is sent (`POST /rsvp/reply`): everybody who is asked to something, and whom they bring.
 *
 * @example
 * send.mutate({ sessionToken, body: replyOf(household, draft, { sendId, noticeVersion }) });
 */
export function replyOf(
  household: RsvpHousehold,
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
    takesWhatsapp: whatsappOf(household, draft),
    travel: travelOf(household, draft),
  };
}
