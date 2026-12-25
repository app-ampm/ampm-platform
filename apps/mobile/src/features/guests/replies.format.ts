import type {
  AttendanceStatus,
  GuestInvited,
  HouseholdReply,
  ReplyChannel,
  ToldChannel,
} from "@ampm/core";
import type { IconName, StatusTone } from "@ampm/ui";

import { peopleWords } from "./guests.format";

/* The words of what guests answered (TW-50, TW-51, D-359). No fetching. */

/** What somebody answered for one function, in the team's words. */
export const ANSWER_WORDS: Readonly<Record<AttendanceStatus, string>> = {
  attending: "Coming",
  not_attending: "Can’t come",
  tentative: "Maybe",
  no_response: "Not answered",
};

export interface ReplyLook {
  readonly label: string;
  readonly tone: StatusTone;
  /** In place of the tone's own; null for none. */
  readonly icon?: IconName | null;
}

/**
 * Where one guest's reply stands over everything they are asked to. An answer still open wins over a "no", since
 * somebody has to ring them.
 *
 * @example
 * replyLook([haldi("attending"), sangeet("not_attending")]); // { label: "Coming to 1 of 2", tone: "success" }
 */
export function replyLook(invitedTo: readonly Pick<GuestInvited, "status">[]): ReplyLook {
  const of = (status: AttendanceStatus): number =>
    invitedTo.filter((one) => one.status === status).length;
  const coming = of("attending");
  if (invitedTo.length === 0) return { label: "Not asked", tone: "neutral", icon: null };
  if (coming === invitedTo.length) return { label: "Coming", tone: "success" };
  if (coming > 0) return { label: `Coming to ${coming} of ${invitedTo.length}`, tone: "success" };
  if (of("tentative") > 0) return { label: "Maybe", tone: "warning" };
  if (of("no_response") > 0) return { label: "Not replied", tone: "warning" };
  return { label: "Can’t come", tone: "neutral", icon: "x" };
}

/** The order a sentence says the answers in: what is settled first. */
const SAID_FIRST: readonly [AttendanceStatus, string][] = [
  ["attending", "Coming to"],
  ["not_attending", "Can’t come to"],
  ["tentative", "Not sure about"],
  ["no_response", "Not answered for"],
];

/**
 * What one guest answered, in a sentence for each answer.
 *
 * @example
 * answersWords([haldi("attending"), sangeet("no_response")]); // "Coming to Haldi. Not answered for Sangeet."
 */
export function answersWords(invitedTo: readonly GuestInvited[]): string | null {
  const said = SAID_FIRST.map(([status, words]) => {
    const names = invitedTo.filter((one) => one.status === status).map(({ name }) => name);
    return names.length > 0 ? `${words} ${names.join(", ")}.` : null;
  });
  return said.filter(Boolean).join(" ") || null;
}

/** How a household told AMPM, as a choice. */
export const TOLD_OPTIONS: readonly { readonly value: ToldChannel; readonly label: string }[] = [
  { value: "phone", label: "By phone" },
  { value: "whatsapp", label: "On WhatsApp" },
  { value: "email", label: "By email" },
  { value: "in_person", label: "In person" },
];

const REPLIED_WORDS: Readonly<Record<ReplyChannel, string>> = {
  web: "Replied from their link",
  phone: "Told us by phone",
  whatsapp: "Told us on WhatsApp",
  email: "Told us by email",
  in_person: "Told us in person",
};

/** One reply in two lines: how it came, then whom it was about and who wrote it down. */
export function replyLines(reply: HouseholdReply): { value: string; detail: string } {
  const { channel, people, coming, writtenBy } = reply;
  const about = `About ${peopleWords(people)}, ${coming} coming`;
  return {
    value: REPLIED_WORDS[channel],
    detail: writtenBy ? `${about}. Written down by ${writtenBy}` : about,
  };
}
