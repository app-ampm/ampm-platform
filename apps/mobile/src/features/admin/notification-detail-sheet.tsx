import type { NotificationView } from "@ampm/core";
import { Sheet } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";

import { messageName, messageWhen } from "./message-names";
import {
  formatMoment,
  notificationChannelLabel,
  notificationStatusLabel,
} from "./notifications.format";

function moment(iso: string | null): string | null {
  return iso ? formatMoment(iso) : null;
}

function notificationFacts(notification: NotificationView): readonly FactRow[] {
  return [
    { key: "how", label: "How", value: notificationChannelLabel(notification.channel) },
    { key: "status", label: "Where it is", value: notificationStatusLabel(notification.status) },
    { key: "why", label: "Why", value: messageWhen(notification.templateKey) },
    {
      key: "about",
      label: "About",
      value: notification.entityType ?? null,
      detail: notification.entityId ?? undefined,
    },
    { key: "created", label: "Written", value: formatMoment(notification.createdAt) },
    { key: "sent", label: "Sent", value: moment(notification.sentAt) },
    { key: "delivered", label: "Arrived", value: moment(notification.deliveredAt) },
  ];
}

export interface NotificationDetailSheetProps {
  readonly notification: NotificationView | null;
  readonly onClose: () => void;
}

/**
 * One sent message in full: how it went, where it is, what it is about and when it was written, sent and
 * arrived. Its words are put together in the reader's own app, so they are not here.
 *
 *   <NotificationDetailSheet notification={selected} onClose={close} />
 */
export function NotificationDetailSheet({ notification, onClose }: NotificationDetailSheetProps) {
  return (
    <Sheet
      open={notification !== null}
      onClose={onClose}
      title={notification ? messageName(notification.templateKey) : "Message"}
      size="full"
      testID="notification-detail"
    >
      {notification ? <FactRows items={notificationFacts(notification)} /> : null}
    </Sheet>
  );
}
