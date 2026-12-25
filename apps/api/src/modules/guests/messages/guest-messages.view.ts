import type { GuestBatch, GuestBatchCounts, GuestBatchState, GuestMessage } from "@ampm/core";

import { fullName } from "../guest-name.js";
import type { BatchRow, BatchTally } from "./guest-batches.repository.js";
import { carriesLink } from "./guest-message-words.js";
import type { MessageRow } from "./guest-recipients.repository.js";

const COUNTED = {
  waiting: "waiting",
  sending: "sending",
  by_hand: "byHand",
  sent: "sent",
  delivered: "delivered",
  failed: "failed",
  cancelled: "cancelled",
} as const satisfies Record<BatchTally["status"], keyof GuestBatchCounts>;

/** How many of a batch's messages are where. */
export function toCounts(tallies: readonly BatchTally[], withLink: boolean): GuestBatchCounts {
  const counts = {
    homes: 0,
    waiting: 0,
    sending: 0,
    byHand: 0,
    sent: 0,
    delivered: 0,
    failed: 0,
    cancelled: 0,
  };
  let opened = 0;
  for (const tally of tallies) {
    counts.homes += tally.homes;
    counts[COUNTED[tally.status]] += tally.homes;
    opened += tally.opened;
  }
  return { ...counts, opened: withLink ? opened : null };
}

/**
 * Where a batch is, read off its messages.
 *
 * @example
 * batchState({ sendAt, cancelledAt: null }, counts, now); // "by_hand": the team has messages to send
 */
export function batchState(
  { sendAt, cancelledAt }: Pick<BatchRow, "sendAt" | "cancelledAt">,
  { waiting, sending, byHand }: GuestBatchCounts,
  now: Date,
): GuestBatchState {
  if (cancelledAt !== null) return "cancelled";
  if (waiting > 0 && sendAt > now) return "scheduled";
  if (waiting + sending > 0) return "sending";
  return byHand > 0 ? "by_hand" : "done";
}

const toInvitation = ({ id, title, invitationType }: MessageRow["batch"]["invitation"]) => ({
  id,
  title,
  type: invitationType,
});

export function toBatch(row: BatchRow, tallies: readonly BatchTally[], now: Date): GuestBatch {
  const own = tallies.filter(({ batchId }) => batchId === row.id);
  const counts = toCounts(own, carriesLink(row.invitation.invitationType));
  return {
    id: row.id,
    invitation: toInvitation(row.invitation),
    versionNumber: row.version.versionNumber,
    channel: row.channel,
    who: { side: row.side, language: row.language, unansweredOnly: row.unansweredOnly },
    state: batchState(row, counts, now),
    sendAt: row.sendAt.toISOString(),
    askedBy: row.asker,
    counts,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Whether somebody of the team sends it, or did: the messages a provider takes have no sender. */
const isByHand = ({ status, sender, reason }: MessageRow): boolean =>
  status === "by_hand" || sender !== null || reason === "wrong_number";

/** A message as the team reads it. Its link is never in it: that is asked for by itself, and only for one sent by hand. */
export function toMessage(row: MessageRow): GuestMessage {
  const { guest, link, sentAt } = row;
  const opened = link?.lastAccessedAt ?? null;
  const { id, name, side } = row.household;
  return {
    id: row.id,
    batchId: row.batchId,
    invitation: toInvitation(row.batch.invitation),
    household: { id, name, side },
    to: guest && fullName(guest),
    channel: row.channel,
    isByHand: isByHand(row),
    status: row.status,
    reason: row.reason,
    sentAt: sentAt?.toISOString() ?? null,
    sentBy: row.sender,
    deliveredAt: row.deliveredAt?.toISOString() ?? null,
    openedAt: opened && sentAt && opened >= sentAt ? opened.toISOString() : null,
  };
}
