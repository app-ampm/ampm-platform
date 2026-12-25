import {
  guestHelpLine,
  guestMessageKey,
  type GuestSettings,
  type GuestSide,
  type HouseholdLanguage,
  type InvitationType,
} from "@ampm/core";

import type { StoredWords } from "../../invitations/invitation-words.js";

/** What a household of this side reads of a version: null when the bride's and the groom's side each have their own words, and nobody said which. */
export function wordsFor(
  { messageText, messageTextBride, messageTextGroom }: StoredWords,
  side: GuestSide,
  othersRead: GuestSide | null,
): string | null {
  if (messageText !== null) return messageText;
  const reads = side === "bride" || side === "groom" ? side : othersRead;
  if (reads === "bride") return messageTextBride;
  return reads === "groom" ? messageTextGroom : null;
}

/** Whether a household of this side has to be told whose words it reads. */
export const needsSide = ({ messageText }: StoredWords, side: GuestSide): boolean =>
  messageText === null && side !== "bride" && side !== "groom";

/** Everything a guest's message says. */
export interface MessageParts {
  readonly type: InvitationType;
  readonly language: HouseholdLanguage;
  /** Whom it greets: the household's name, or the person's who tries it. */
  readonly household: string;
  readonly words: string;
  readonly wedding: string;
  readonly settings: Pick<GuestSettings, "rsvpPhone" | "rsvpHours"> | null;
  /** The household's own link; null for a save the date. */
  readonly link: string | null;
}

/** A message as the notifications module takes it: which template, and what fills it. */
export interface MessageToSend {
  readonly templateKey: string;
  readonly variables: Readonly<Record<string, string>>;
}

/** Whether this kind of invitation opens the household's page: a save the date asks for nothing yet. */
export const carriesLink = (type: InvitationType): boolean => type !== "save_the_date";

/**
 * The template and the values of one household's message.
 *
 * @example
 * messageOf({ type: "invitation", language: "hi", household: "Sharma family", … }).templateKey;
 * // "guest_message.invitation.hi"
 */
export function messageOf(parts: MessageParts): MessageToSend {
  const { type, language, household, words, wedding, settings, link } = parts;
  const phone = settings?.rsvpPhone;
  const help = phone ? guestHelpLine(language, { phone, hours: settings.rsvpHours }) : "";
  const variables = { household, words, wedding, ...(link === null ? {} : { link, help }) };
  return { templateKey: guestMessageKey(type, language), variables };
}
