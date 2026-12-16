import { isMandatoryEvent, type NotificationChannel } from "@ampm/core";

import type { NotificationRepository } from "./notification.repository.js";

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
 * D-211). A user gets WhatsApp only once they have opted in (U-10); otherwise the notice goes by email
 * (AC-29.7). A security message (`required`) and a mandatory topic's event (`isMandatoryEvent`) go
 * whatever the stored preference says; every other one follows it. A guest's or an external
 * recipient's notice has no per-person preference.
 *
 * @example
 * const channel = await recipientChannel(input, repository); // "email" for an un-opted WhatsApp notice
 */
export async function recipientChannel(
  notice: RoutedNotice,
  repository: NotificationRepository,
): Promise<NotificationChannel | null> {
  if (notice.recipientType !== "user") return notice.channel;
  const channel =
    notice.channel === "whatsapp" && !(await repository.isWhatsappOptedIn(notice.recipientId))
      ? "email"
      : notice.channel;
  if (notice.required === true || isMandatoryEvent(notice.eventType)) return channel;
  const enabled = await repository.isChannelEnabled(notice.recipientId, notice.eventType, channel);
  return enabled ? channel : null;
}
