import { TabBar } from "@ampm/ui";

import { phoneAreasFor } from "./staff-areas";
import { activeStaffArea } from "./staff-routes";
import { TAB_BAR_TEST_ID, type PersonTabBarProps } from "./tab-bar.types";
import { useAreaNavigation } from "./use-area-navigation";
import { useStaffWaiting } from "./use-staff-waiting";
import { useUnreadNoticeCount } from "./use-unread-notices";

/**
 * The team's tabs: the first four areas the person's roles grant, then More with the rest and their
 * account. Gold counts say who is waiting on AMPM.
 */
export function StaffTabBar({ me, pathname }: PersonTabBarProps) {
  const { open } = useAreaNavigation();
  const waiting = useStaffWaiting(me);
  const unread = useUnreadNoticeCount();
  const { tabs } = phoneAreasFor(me);
  const active = activeStaffArea(pathname)?.key ?? "";
  // An area that waits in More shows More as the open tab.
  const isTab = tabs.some((area) => area.key === active);
  return (
    <TabBar
      items={tabs.map((area) => ({
        key: area.key,
        label: area.tabLabel,
        icon: area.key === "settings" ? "menu" : area.icon,
        href: area.href,
        badge: area.key === "settings" ? unread : waiting[area.key],
      }))}
      activeKey={isTab || active === "" ? active : "settings"}
      onSelect={(key) => {
        const area = tabs.find((candidate) => candidate.key === key);
        if (area) open(area.href);
      }}
      testID={TAB_BAR_TEST_ID}
    />
  );
}
