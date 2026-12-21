import {
  listInWords,
  type NotificationChannel,
  type NotificationStatus,
  type NotificationView,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

import { formatMoment } from "./audit-log.format";
import { messageName } from "./message-names";

/*
 * The words of the sent messages: how each one went, and whether it arrived. No fetching, no rules.
 */

// A message's times read as the history's do; re-exported so a screen imports every one of its
// formatters from this one module.
export { formatMoment };

const CHANNEL_LABEL: Record<NotificationChannel, string> = {
  in_app: "In the app",
  email: "Email",
  whatsapp: "WhatsApp",
  sms: "Text message",
  push: "Phone alert",
};

export function notificationChannelLabel(channel: NotificationChannel): string {
  return CHANNEL_LABEL[channel];
}

/** "Email and phone alert", the first one in capitals only. */
export function channelsInWords(channels: readonly NotificationChannel[]): string {
  return listInWords(
    channels.map((channel, index) => {
      const label = CHANNEL_LABEL[channel];
      const isName = channel === "whatsapp";
      return index === 0 || isName ? label : `${label.charAt(0).toLowerCase()}${label.slice(1)}`;
    }),
  );
}

const STATUS_LABEL: Record<NotificationStatus, string> = {
  queued: "Waiting",
  sent: "Sent",
  delivered: "Arrived",
  failed: "Not sent",
  read: "Read",
};

/** Deep peacock once it arrived or was read, gold when it was not sent, quiet while it is on its way. */
const STATUS_TONE: Record<NotificationStatus, StatusTone> = {
  queued: "neutral",
  sent: "info",
  delivered: "success",
  failed: "danger",
  read: "success",
};

export function notificationStatusLabel(status: NotificationStatus): string {
  return STATUS_LABEL[status];
}

export function notificationStatusTone(status: NotificationStatus): StatusTone {
  return STATUS_TONE[status];
}

/** What a screen reader hears for one sent message. */
export function notificationSummary(notification: NotificationView): string {
  return `${messageName(notification.templateKey)}, ${notificationChannelLabel(
    notification.channel,
  )}, ${notificationStatusLabel(notification.status)}, ${formatMoment(notification.createdAt)}`;
}
