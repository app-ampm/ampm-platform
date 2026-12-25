import { TabBar } from "@ampm/ui";

import { activeClientArea, clientAreasFor } from "./client-areas";
import { useClientChatUnread } from "./client-chat";
import { TAB_BAR_TEST_ID, type PersonTabBarProps } from "./tab-bar.types";
import { useAreaNavigation } from "./use-area-navigation";
import { useClientWaiting } from "./use-client-waiting";

/**
 * The client app's tabs; a locked one opens the page that explains it. Gold counts say what waits for
 * them: a proposal to answer, notices they have not seen, and on Home the chats AMPM has answered. A phone
 * opens the chat from Home's card and shows it under Home; wider windows give it a pill of its own.
 */
export function ClientTabBar({ me, pathname }: PersonTabBarProps) {
  const { open } = useAreaNavigation();
  const waiting = { ...useClientWaiting(), home: useClientChatUnread() };
  const areas = clientAreasFor(me);
  return (
    <TabBar
      items={areas.map(({ key, label, icon, href, locked }) => ({
        key,
        label,
        icon,
        href,
        locked,
        badge: waiting[key],
      }))}
      activeKey={activeClientArea(pathname, me)?.key ?? ""}
      onSelect={(key) => {
        const area = areas.find((candidate) => candidate.key === key);
        if (area) open(area.href);
      }}
      testID={TAB_BAR_TEST_ID}
    />
  );
}
