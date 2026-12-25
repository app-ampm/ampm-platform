import {
  CLOCK_TIME,
  indiaMoment,
  isQuietTime,
  type GuestBatchInput,
  type GuestLinkSide,
  type GuestMessageChannel,
  type GuestSide,
  type HouseholdLanguage,
  type InvitationListItem,
} from "@ampm/core";

/* The form for the next batch (Admin-Invitations, D-373): what it holds, checks and sends. No fetching, no rendering. */

/** Every side, or every language. */
export const ALL = "all";
export type All = typeof ALL;

export interface NextBatchDraft {
  readonly channel: GuestMessageChannel;
  readonly side: GuestSide | All;
  readonly language: HouseholdLanguage | All;
  readonly unansweredOnly: boolean;
  /** Those who have it already get it again. */
  readonly again: boolean;
  /** Whose words the households of both sides read, or of neither; null until somebody says. */
  readonly othersRead: GuestLinkSide | null;
  readonly isLater: boolean;
  readonly day: string;
  readonly time: string;
}

/** The ways AMPM sends one, of those it is meant to go by: a printed card and a text message go another way. */
export const waysOf = ({ channels }: Pick<InvitationListItem, "channels">): GuestMessageChannel[] =>
  (["whatsapp", "email"] as const).filter((way) => channels.includes(way));

/** Whether an invitation can go to the guests from here: the family said yes to it, and it goes by a way AMPM sends. */
export const isSendable = (invitation: Pick<InvitationListItem, "channels" | "status">): boolean =>
  invitation.status === "approved" && waysOf(invitation).length > 0;

/** The form as it opens on an invitation: to everybody, and a reminder to those who have still to answer. */
export const draftFor = (
  invitation: Pick<InvitationListItem, "channels" | "type">,
): NextBatchDraft => ({
  channel: waysOf(invitation)[0] ?? "whatsapp",
  side: ALL,
  language: ALL,
  unansweredOnly: invitation.type === "reminder",
  again: false,
  othersRead: null,
  isLater: false,
  day: "",
  time: "",
});

export interface TimeFaults {
  readonly day?: string;
  readonly time?: string;
}

/**
 * What is wrong with the time somebody chose; empty while it goes now, or at a time that is right.
 *
 * @example
 * timeFaults({ ...draft, isLater: true, day: "2027-01-08", time: "22:00" }, now).time;
 * // "Choose a time between 09:00 and 21:00"
 */
export function timeFaults({ isLater, day, time }: NextBatchDraft, now: Date): TimeFaults {
  if (!isLater) return {};
  const isDay = /^\d{4}-\d{2}-\d{2}$/u.test(day);
  const isTime = CLOCK_TIME.test(time);
  if (!isDay || !isTime) {
    return {
      ...(isDay ? {} : { day: "Choose the day" }),
      ...(isTime ? {} : { time: "Write a time, such as 11:00" }),
    };
  }
  const at = indiaMoment(day, time);
  if (isQuietTime(at)) return { time: "Choose a time between 09:00 and 21:00" };
  return at < now ? { day: "Choose a time that is still to come" } : {};
}

const orNull = <Value extends string>(value: Value | All): Value | null =>
  value === ALL ? null : value;

/** What the form asks the server, to count and then to send; null while its time is not right. */
export function requestFrom(
  invitationId: string,
  draft: NextBatchDraft,
  now: Date,
): GuestBatchInput | null {
  if (Object.keys(timeFaults(draft, now)).length > 0) return null;
  const { channel, side, language, unansweredOnly, again, othersRead, isLater, day, time } = draft;
  return {
    invitationId,
    channel,
    side: orNull(side),
    language: orNull(language),
    unansweredOnly,
    again,
    othersRead,
    sendAt: isLater ? indiaMoment(day, time).toISOString() : null,
  };
}
