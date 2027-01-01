import type { NotificationView } from "@ampm/core";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { messageName } from "./message-names";
import { notificationFacts } from "./notifications.format";

/**
 * One sent message beside the list of them (AHistory's side panel): how it went, where it is, and when.
 *
 *   <NotificationPanel notification={beside} />
 */
export function NotificationPanel({ notification }: { readonly notification: NotificationView }) {
  return (
    <Panel title={messageName(notification.templateKey)} testID="notification-panel">
      <FactRows items={notificationFacts(notification)} isNarrow />
    </Panel>
  );
}
