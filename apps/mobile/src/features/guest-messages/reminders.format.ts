import {
  formatShortDay,
  type GuestLinkSide,
  type GuestReminders,
  type GuestRemindersInput,
  type GuestRemindersPolicy,
  type InvitationListItem,
} from "@ampm/core";

import type { FactRow } from "@/components/fact-rows";

import { homesWords, OTHERS_READ } from "./guest-messages.format";

/* The reminders that go out by themselves (TW-41, D-375): their words, and the form that switches them on. No fetching. */

const daysWords = (days: number): string => (days === 1 ? "1 day" : `${days} days`);

/**
 * How often a home that has not answered is reminded.
 *
 * @example
 * rhythmWords({ everyDays: 7, times: 2, callAfterDays: 2 });
 * // "7 days after the invitation, and once more 7 days later"
 */
export function rhythmWords({ everyDays, times }: GuestRemindersPolicy): string {
  const days = daysWords(everyDays);
  if (times === 1) return `${days} after the invitation`;
  if (times === 2) return `${days} after the invitation, and once more ${days} later`;
  return `Every ${days} after the invitation, ${times} times`;
}

/** What comes after the last one: "Then they are on the list to call, 2 days later". */
export function thenWords({ callAfterDays }: GuestRemindersPolicy): string {
  const when = callAfterDays === 0 ? "the same day" : `${daysWords(callAfterDays)} later`;
  return `Then they are on the list to call, ${when}`;
}

type Chosen = NonNullable<GuestReminders["invitation"]>;

const chosenRow = (key: string, label: string, { title, isAgreed }: Chosen): FactRow => ({
  key,
  label,
  value: title,
  ...(isAgreed ? {} : { detail: "The family’s yes is no longer there, so it doesn’t go" }),
});

/** Which goes, how often, and when the next do. */
export function reminderFacts(reminders: GuestReminders, now: Date): readonly FactRow[] {
  const { invitation, hindiInvitation, othersRead, policy, next } = reminders;
  if (invitation === null) return [];
  const side = OTHERS_READ.find(({ value }) => value === othersRead);
  return [
    chosenRow("what", "What goes", invitation),
    ...(hindiInvitation ? [chosenRow("hindi", "In Hindi", hindiInvitation)] : []),
    ...(side
      ? [
          {
            key: "others",
            label: "Both sides",
            value: `They read the words of the ${side.label.toLowerCase()}`,
          },
        ]
      : []),
    { key: "when", label: "When", value: rhythmWords(policy), detail: thenWords(policy) },
    {
      key: "next",
      label: "Next",
      value: next
        ? `${formatShortDay(next.on, now)}, to ${homesWords(next.homes)}`
        : "None due now",
    },
  ];
}

/** The reminders of a wedding that can go: the family said yes to their words. */
export const remindersReady = (
  invitations: readonly InvitationListItem[],
): readonly InvitationListItem[] =>
  invitations.filter(({ type, status }) => type === "reminder" && status === "approved");

/** For the homes that read Hindi: the same reminder as everybody. */
export const SAME = "same";

export interface RemindersDraft {
  /** Empty until one is chosen. */
  readonly invitationId: string;
  readonly hindiInvitationId: string;
  readonly othersRead: GuestLinkSide | null;
}

/** The form as it opens: what is set, or the one reminder there is. */
export const remindersDraft = (
  { invitation, hindiInvitation, othersRead }: GuestReminders,
  ready: readonly InvitationListItem[],
): RemindersDraft => ({
  invitationId: invitation?.id ?? (ready.length === 1 ? (ready[0]?.id ?? "") : ""),
  hindiInvitationId: hindiInvitation?.id ?? SAME,
  othersRead,
});

/** What to send; null while no reminder is chosen. */
export function remindersRequest({
  invitationId,
  hindiInvitationId,
  othersRead,
}: RemindersDraft): GuestRemindersInput | null {
  if (invitationId === "") return null;
  const isSame = hindiInvitationId === SAME || hindiInvitationId === invitationId;
  return { invitationId, hindiInvitationId: isSame ? null : hindiInvitationId, othersRead };
}
