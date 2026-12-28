import type { ExternalChannel, NotificationChannel, NotificationStatus } from "@ampm/core";
import { errors } from "@ampm/core";

import { gateRefOf } from "./notification-data.js";
import type { GatedNotification } from "./notification-send-gates.js";
import type { NotificationRow } from "./notification.repository.js";

/*
 * What a caller queues, and the pure rules the send path applies to a row: how its status may move,
 * which channels carry an address, and what a send gate reads. Split from notification.service.ts to
 * keep the service to its flow (code.md).
 */

/** A user or a guest token: the delivery address is read from their record when the message is sent. */
interface RecordRecipient {
  readonly recipientType: "user" | "guest";
  readonly recipientId: string;
}

/**
 * Someone outside AMPM (D-188 §5), such as the contact AMPM entered for a hotel: `recipientId` is the
 * record the message is about (a hotel information request's id) and `recipientAddress` the address it
 * goes to (an email address for email, a mobile for SMS and WhatsApp). The address is held, RESTRICTED-CONTACT, only
 * until the row leaves `queued`; no channel preference applies, as there is no user to hold one.
 */
interface ExternalRecipient {
  readonly recipientType: "external";
  readonly recipientId: string;
  readonly recipientAddress: string;
}

/** What a caller asks to notify someone of; `eventType` keys the per-user channel preference. */
interface NotificationMessage {
  readonly channel: NotificationChannel;
  readonly eventType: string;
  readonly templateKey: string;
  readonly entityType?: string | null;
  readonly entityId?: string | null;
  /** Per-notification render variables (e.g. the activation link); stored server-only on the row. */
  readonly variables?: Readonly<Record<string, string>>;
  /**
   * A security message the person must get whatever their preferences say (a sign-in code, D-147):
   * it skips the per-user channel preference.
   */
  readonly required?: boolean;
  /**
   * The email's Reply-To (D-188 §5: hotel-form email uses `hotel_form.policy.replyTo`); held on the row
   * until it leaves `queued`, as the render variables are.
   */
  readonly replyTo?: string;
  /**
   * A non-secret reference the send gate of the template's family compares at send time (D-188 §5: a
   * hotel form link email carries its link's generation, so a link reissued meanwhile is never sent).
   * Held with the render variables until the row leaves `queued`; never rendered or handed to an adapter.
   */
  readonly gateRef?: string;
}

/**
 * A notification to queue: who it goes to and what it says.
 *
 * @example
 * await notifications.queue({ recipientType: "external", recipientId: request.id,
 *   recipientAddress: request.recipientEmail, channel: "email", eventType: "hotel_form.link",
 *   templateKey: "hotel_form.link", variables, ...(policy.replyTo ? { replyTo: policy.replyTo } : {}) });
 */
export type QueueNotification = (RecordRecipient | ExternalRecipient) & NotificationMessage;

export type QueueResult = { suppressed: true } | { suppressed: false; notificationId: string };

/** The mechanics the status may move through; a notification is not a policy-governed transition (§7). */
const ADVANCES: Record<NotificationStatus, readonly NotificationStatus[]> = {
  queued: ["sent", "delivered", "failed"],
  sent: ["delivered", "failed"],
  delivered: ["read"],
  failed: [],
  read: [],
};

export function canAdvance(from: NotificationStatus, to: NotificationStatus): boolean {
  return ADVANCES[from].includes(to);
}

/** The channels an external recipient's address can serve: an email address, or a mobile for SMS and WhatsApp. */
export const ADDRESSED_CHANNELS: readonly NotificationChannel[] = ["email", "sms", "whatsapp"];

/** An external recipient needs an address, on a channel that delivers to one (fails closed, D-188 §5). */
export function checkExternal(input: QueueNotification): void {
  if (input.recipientType !== "external") return;
  if (input.recipientAddress.trim() === "") {
    throw errors.internal("An external notification needs the recipient's address");
  }
  if (!ADDRESSED_CHANNELS.includes(input.channel)) {
    throw errors.internal(`An external notification cannot go by ${input.channel}`);
  }
}

/** The channels delivered through the adapter; in-app is delivered by the service, so it maps to null. */
export function externalChannel(channel: NotificationChannel): ExternalChannel | null {
  return channel === "email" || channel === "sms" || channel === "whatsapp" || channel === "push"
    ? channel
    : null;
}

/**
 * What a send gate reads of a row: what it is and is about, and its gate reference; never its address
 * or render variables.
 */
export function gatedOf(row: NotificationRow): GatedNotification {
  return {
    templateKey: row.templateKey,
    recipientType: row.recipientType,
    recipientId: row.recipientId,
    channel: row.channel,
    entityType: row.entityType,
    entityId: row.entityId,
    gateRef: gateRefOf(row.data),
  };
}
