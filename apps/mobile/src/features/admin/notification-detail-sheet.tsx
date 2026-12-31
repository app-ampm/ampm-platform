import type { NotificationView } from "@ampm/core";
import { Sheet } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";

import { messageName } from "./message-names";
import { notificationFacts } from "./notifications.format";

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
