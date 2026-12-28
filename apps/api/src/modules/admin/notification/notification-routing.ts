import { isLockedOn, topicOfEvent, type NotificationChannel } from "@ampm/core";

import { gateRefOf, renderVariablesOf, storedDataOf } from "./notification-data.js";
import type {
  NewNotification,
  NotificationRepository,
  NotificationRow,
} from "./notification.repository.js";

/** The parts of a queued notice that decide how, and whether, it reaches its recipient. */
export interface RoutedNotice {
  readonly recipientType: "user" | "guest" | "external";
  readonly recipientId: string;
  readonly channel: NotificationChannel;
  readonly eventType: string;
  readonly required?: boolean;
}

/**
 * The channel a notice goes by, or null when the recipient's preference silences it (W2 slice 2c,
 * D-211). A security message (`required`) and a mandatory topic's event (`isLockedOn`) go
 * whatever the stored preference says; every other one follows it. A guest's or an external
 * recipient's notice has no per-person preference; a guest's goes by WhatsApp only once their household
 * said yes to it, as a user's does (D-372).
 *
 * A WhatsApp notice goes by WhatsApp only when it can (D-244): `whatsappReady` (a live provider and an
 * approved WhatsApp version of the template), the user opted in (U-10), and WhatsApp left on for the
 * event. Otherwise it goes by email (AC-29.7), as it would have before.
 *
 * @example
 * const channel = await recipientChannel(input, repository, false); // "email": no provider yet
 */
export async function recipientChannel(
  notice: RoutedNotice,
  repository: NotificationRepository,
  whatsappReady = false,
): Promise<NotificationChannel | null> {
  if (notice.recipientType === "guest" && notice.channel === "whatsapp") {
    const contact = whatsappReady ? await repository.guestContact(notice.recipientId) : null;
    return contact?.isWhatsappOptedIn ? "whatsapp" : "email";
  }
  if (notice.recipientType !== "user") return notice.channel;
  if (notice.channel !== "whatsapp") return preferred(notice, notice.channel, repository);
  if (whatsappReady && (await repository.isWhatsappOptedIn(notice.recipientId))) {
    const whatsapp = await preferred(notice, "whatsapp", repository);
    if (whatsapp !== null) return whatsapp;
  }
  return preferred(notice, "email", repository);
}

/**
 * The channel if the user's preference lets this event through it, or null. The preference is the topic's:
 * an event type added to a topic after someone turned it off has no stored choice of its own, and stays
 * off for them with the rest (D-265), as their settings show it.
 */
async function preferred(
  notice: RoutedNotice,
  channel: NotificationChannel,
  repository: NotificationRepository,
): Promise<NotificationChannel | null> {
  const topic = topicOfEvent(notice.eventType);
  if (notice.required === true || isLockedOn(topic, channel)) return channel;
  const eventTypes = topic?.eventTypes ?? [notice.eventType];
  const enabled = await repository.isChannelEnabled(notice.recipientId, eventTypes, channel);
  return enabled ? channel : null;
}

/**
 * Whether a WhatsApp message can go by email instead: a user signs in with one, a guest may have none (D-372).
 *
 * @example
 * if (await hasEmailToo(row, repository)) await repository.create(emailFallbackOf(row));
 */
export async function hasEmailToo(
  { recipientType, recipientId }: Pick<NotificationRow, "recipientType" | "recipientId">,
  repository: NotificationRepository,
): Promise<boolean> {
  if (recipientType !== "guest") return recipientType === "user";
  return ((await repository.guestContact(recipientId))?.email ?? null) !== null;
}

/**
 * The email that replaces a WhatsApp notice the provider refused, never managed to send (D-244) or could not deliver
 * (D-439): the same recipient, template, subject record and render data, by email. Built from the row while it has its
 * data, which is cleared once it fails.
 *
 * @example
 * await repository.create(emailFallbackOf(row));
 */
export function emailFallbackOf(row: NotificationRow): NewNotification {
  return {
    recipientType: row.recipientType,
    recipientId: row.recipientId,
    channel: "email",
    templateKey: row.templateKey,
    entityType: row.entityType,
    entityId: row.entityId,
    data: storedDataOf(renderVariablesOf(row.data), gateRefOf(row.data) ?? undefined) ?? null,
    recipientAddress: null,
    replyTo: row.replyTo,
  };
}
