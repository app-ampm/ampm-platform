import { View } from "react-native";

import { useOwnNotifications } from "@ampm/api-client";
import { Button } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { NoticeRow } from "./notice-row";

const LATEST = 3;

/**
 * The last few things AMPM told the person, on a wide home (Portal-Home), with the way to them all. Quiet
 * while there is nothing, or when they don't load: the notices have a page of their own.
 */
export function WhatsNew() {
  const link = usePageLink();
  const { items } = useOwnNotifications({ limit: LATEST });
  if (items.length === 0) return null;
  return (
    <Panel
      title="What’s new"
      tone="night"
      trailing={
        <Button variant="link" size="sm" {...link("/account/notifications")} testID="whats-new-all">
          See them all
        </Button>
      }
      testID="whats-new"
    >
      <View>
        {items.slice(0, LATEST).map((notice, index) => (
          <NoticeRow key={notice.id} notice={notice} isCard={false} isFirst={index === 0} />
        ))}
      </View>
    </Panel>
  );
}
