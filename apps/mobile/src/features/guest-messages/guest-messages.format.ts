import {
  capitalised,
  clockTime,
  formatNearDay,
  listInWords,
  type GuestBatch,
  type GuestBatchCheck,
  type GuestBatchCounts,
  type GuestLinkSide,
  type GuestMessage,
  type GuestMessageChannel,
  type GuestMessageReason,
  type GuestMessageStatus,
} from "@ampm/core";
import type { StatusChipProps } from "@ampm/ui";
import type { Href } from "expo-router";

import { LANGUAGE_WORDS, SIDE_WORDS } from "@/features/guests/guests.format";

/* What the team reads about what a wedding's guests were sent (TW-41, TW-54, D-372, D-373), and where it is. */

export type Chip = Pick<StatusChipProps, "label" | "tone">;

/** A household, as it is counted when something is sent: "61 homes". */
export const homesWords = (count: number): string => (count === 1 ? "1 home" : `${count} homes`);

export const CHANNEL_WORDS: Readonly<Record<GuestMessageChannel, string>> = {
  whatsapp: "WhatsApp",
  email: "Email",
};

/** Those of the guests it goes to, as they follow its name; empty for everybody. */
const partsOf = ({ side, language, unansweredOnly }: GuestBatch["who"]): string =>
  [
    side && SIDE_WORDS[side].long.toLowerCase(),
    unansweredOnly && "not answered yet",
    language && `in ${LANGUAGE_WORDS[language]}`,
  ]
    .filter(Boolean)
    .join(", ");

/** To whom a batch went: "Bride’s side, in Hindi". */
export const whoWords = ({ who }: Pick<GuestBatch, "who">): string =>
  capitalised(partsOf(who) || "everybody");

/**
 * A batch by what went and to whom.
 *
 * @example
 * batchName(batch); // "Save the date, bride’s side"
 */
export function batchName({ invitation, who }: Pick<GuestBatch, "invitation" | "who">): string {
  return [invitation.title, partsOf(who)].filter(Boolean).join(", ");
}

/** How it goes and when: "WhatsApp, 12 October". */
export const batchWhen = ({ channel, sendAt }: Pick<GuestBatch, "channel" | "sendAt">, now: Date) =>
  `${CHANNEL_WORDS[channel]}, ${formatNearDay(sendAt, now)}`;

/** A day and a time of it: "7 November at 11:00". */
export const momentWords = (iso: string, now: Date): string =>
  `${formatNearDay(iso, now)} at ${clockTime(iso)}`;

/** Where a batch is, as its chip says it. */
export function batchChip({ state, sendAt, counts }: GuestBatch, now: Date): Chip {
  switch (state) {
    case "scheduled":
      return { label: `Goes ${momentWords(sendAt, now)}`, tone: "warning" };
    case "sending":
      return { label: "On its way", tone: "warning" };
    case "by_hand":
      return { label: `${counts.byHand} to send by hand`, tone: "danger" };
    case "cancelled":
      return { label: "Called off", tone: "neutral" };
    default:
      return { label: "Sent", tone: "success" };
  }
}

/**
 * How much of what went was opened, from 0 to 1; null where nothing says so: nothing went yet, or it carries no link.
 *
 * @example
 * openedShare({ sent: 40, delivered: 60, opened: 41, … }); // 0.41
 */
export function openedShare({ sent, delivered, opened }: GuestBatchCounts): number | null {
  const went = sent + delivered;
  return opened === null || went === 0 ? null : opened / went;
}

export const percentWords = (share: number): string => `${Math.round(share * 100)}%`;

/** "104 opened"; null where nothing says so. */
export const openedWords = ({ opened }: Pick<GuestBatchCounts, "opened">): string | null =>
  opened === null ? null : `${opened} opened`;

const STATUS: Readonly<Record<GuestMessageStatus, Chip>> = {
  waiting: { label: "Waiting", tone: "neutral" },
  sending: { label: "On its way", tone: "warning" },
  by_hand: { label: "Send it by hand", tone: "danger" },
  sent: { label: "Sent", tone: "info" },
  delivered: { label: "Arrived", tone: "success" },
  failed: { label: "Didn’t arrive", tone: "danger" },
  cancelled: { label: "Not sent", tone: "neutral" },
};

/** Where one household's message is; once they opened its link, that says more than any other word. */
export const messageChip = ({
  status,
  openedAt,
}: Pick<GuestMessage, "status" | "openedAt">): Chip =>
  openedAt === null ? STATUS[status] : { label: "Opened", tone: "success" };

/** Why it did not arrive, or was not sent. */
export const REASON_WORDS: Readonly<Record<GuestMessageReason, string>> = {
  no_address: "No number or email we can use",
  refused: "The number or address was refused",
  bounced: "The email came back",
  gave_up: "It didn’t go through after several tries",
  wrong_number: "Wrong number",
  answered: "They had answered already",
  left_list: "They are off the list",
  words_changed: "The words changed first",
  called_off: "Called off",
};

const given = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/**
 * What a message's row says under the household's name: to whom and how, and what came of it.
 *
 * @example
 * messageLine(message, now); // "Rohan Kapoor. WhatsApp by Aman, 12 October"
 */
export function messageLine(message: GuestMessage, now: Date): string {
  const { to, channel, isByHand, sentBy, sentAt, reason } = message;
  const by = isByHand ? ` by ${sentBy ? given(sentBy.name) : "hand"}` : "";
  const when = sentAt ? `, ${formatNearDay(sentAt, now)}` : "";
  const how = `${CHANNEL_WORDS[channel]}${by}${when}`;
  return [to, reason ? REASON_WORDS[reason] : how].filter(Boolean).join(". ");
}

/** "3 messages didn’t arrive". */
export const failedWords = (count: number): string =>
  `${count === 1 ? "1 message" : `${count} messages`} didn’t arrive`;

/**
 * How the homes of a batch are reached, before it goes.
 *
 * @example
 * waysWords(check); // "60 by WhatsApp, 10 by email and 4 for you to send by hand"
 */
export function waysWords({
  byWhatsapp,
  byEmail,
  byHand,
}: Pick<GuestBatchCheck, "byWhatsapp" | "byEmail" | "byHand">): string {
  const ways = [
    byWhatsapp > 0 && `${byWhatsapp} by WhatsApp`,
    byEmail > 0 && `${byEmail} by email`,
    byHand > 0 && `${byHand} for you to send by hand`,
  ].filter((way) => way !== false);
  return listInWords(ways);
}

/** How many of a batch's homes it reaches: those with nothing to write to are counted apart. */
export const reachedHomes = ({
  homes,
  unreachable,
}: Pick<GuestBatchCheck, "homes" | "unreachable">): number => homes - unreachable;

const have = (count: number): string => (count === 1 ? "has" : "have");

/** What else somebody should know before a batch goes: who is left out, and who has nothing to answer. */
export function checkNotes({
  haveItAlready,
  unreachable,
  askedToNothing,
}: Pick<GuestBatchCheck, "haveItAlready" | "unreachable" | "askedToNothing">): string[] {
  return [
    unreachable > 0 &&
      `${homesWords(unreachable)} ${have(unreachable)} no number or email we can use. They show under “Didn’t arrive”.`,
    haveItAlready > 0 && `${homesWords(haveItAlready)} ${have(haveItAlready)} it already.`,
    askedToNothing > 0 &&
      `${homesWords(askedToNothing)} ${askedToNothing === 1 ? "isn’t" : "aren’t"} asked to any function yet, so there is nothing to answer.`,
  ].filter((note) => note !== false);
}

/** Whose words the households of both sides read, or of neither. */
export const OTHERS_READ: readonly { readonly value: GuestLinkSide; readonly label: string }[] = [
  { value: "bride", label: SIDE_WORDS.bride.long },
  { value: "groom", label: SIDE_WORDS.groom.long },
];

/** The page's address, for a role that sends nothing. */
export const NOT_THEIRS_TO_SEND = {
  icon: "lock",
  title: "Not available for your role",
  description: "The RSVP team and the Super Admin send the invitations to the guests.",
} as const;

/* Where the pages are. */

export const sendInvitationHref = (projectId: string, invitationId?: string): Href => ({
  pathname: "/weddings/[projectId]/invitations/send",
  params: { projectId, ...(invitationId ? { invitation: invitationId } : {}) },
});

export const sentBatchHref = (projectId: string, batchId: string): Href => ({
  pathname: "/weddings/[projectId]/invitations/sent/[batchId]",
  params: { projectId, batchId },
});
