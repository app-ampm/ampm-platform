import {
  capitalised,
  listInWords,
  type InvitationChannel,
  type InvitationListItem,
  type InvitationSide,
  type InvitationType,
  type InvitationWords,
} from "@ampm/core";

import type { DesignLook } from "@/features/designs/design-look";

/* What an invitation is and how it goes out, as its family and the team both read and see it (CP-30, TW-41, D-338). */

const TYPE: Readonly<Record<InvitationType, string>> = {
  save_the_date: "Save the date",
  invitation: "Invitation",
  reminder: "Reminder",
  update: "News for the guests",
};

/** What an invitation is, in a word or two. */
export const typeName = (type: InvitationType): string => TYPE[type];

const CHANNEL: Readonly<Record<InvitationChannel, string>> = {
  whatsapp: "WhatsApp",
  email: "email",
  sms: "text message",
  print: "printed cards",
};
/** How an invitation can go out, in the order they are asked for most. */
export const CHANNELS: readonly InvitationChannel[] = ["whatsapp", "print", "email", "sms"];

/** One way it goes out, as it starts a line: "Printed cards". */
export const channelName = (channel: InvitationChannel): string => capitalised(CHANNEL[channel]);

/**
 * How it is meant to reach the guests, in the order of `CHANNELS`.
 *
 * @example
 * channelsLine(["print", "whatsapp"]); // "WhatsApp and printed cards"
 */
export const channelsLine = (channels: readonly InvitationChannel[]): string =>
  capitalised(
    listInWords(CHANNELS.filter((each) => channels.includes(each)).map((c) => CHANNEL[c])),
  );

const SIDE: Readonly<Record<InvitationSide, string>> = {
  both: "Everyone",
  bride: "Bride’s side",
  groom: "Groom’s side",
};
export const sideName = (side: InvitationSide): string => SIDE[side];

/** Its words for one side; those for everyone where they are the same, and null while there are none. */
export const wordsFor = (words: InvitationWords, side: InvitationSide): string | null =>
  (words.find((each) => each.side === side) ?? words.find((each) => each.side === "both"))?.text ??
  null;

/** How it is drawn until it has a picture: as cards and envelopes, whatever it is. */
export const lookOf = ({ title }: Pick<InvitationListItem, "title">): DesignLook => ({
  title,
  category: "invitation",
  function: null,
});

/**
 * What it is and how it goes out, under its name: what it is only where the name doesn't say so already.
 *
 * @example
 * aboutLine({ title: "A week to go", type: "reminder", channels: ["whatsapp"] }); // "Reminder. WhatsApp."
 * aboutLine({ title: "Save the date", type: "save_the_date", channels: ["whatsapp"] }); // "WhatsApp."
 */
export function aboutLine({
  title,
  type,
  channels,
}: Pick<InvitationListItem, "title" | "type" | "channels">): string {
  const what = typeName(type);
  const isSaid = title.toLowerCase().includes(what.toLowerCase());
  const how = `${channelsLine(channels)}.`;
  return isSaid ? how : `${what}. ${how}`;
}
