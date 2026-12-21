import type { Href } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { staffRoleNames } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { Avatar, Button, NavRail, Row, Stack, Text, type NavRailItem } from "@ampm/ui";

import { useSignOut } from "./sign-out";
import {
  activeStaffArea,
  activeStaffPage,
  staffAreasFor,
  type StaffArea,
  type StaffAreaKey,
} from "./staff-areas";
import { useAreaNavigation } from "./use-area-navigation";
import { useStaffWaiting } from "./use-staff-waiting";
import { useUnreadNoticeCount } from "./use-unread-notices";

export interface StaffRailProps {
  /** Not there yet while `/me` loads: the rail's frame is drawn, its areas and person once it answers. */
  readonly me: MeResponse | undefined;
  readonly pathname: string;
  /** Icons only: windows from 768 to 1199. */
  readonly collapsed: boolean;
}

/** Where people wait on AMPM: above the menu's line. */
const WAITING_AREAS: ReadonlySet<StaffAreaKey> = new Set(["home", "chat", "enquiries"]);

interface PersonProps {
  readonly me: MeResponse;
  readonly collapsed: boolean;
}

/** The signed-in person at the foot of the rail, with sign-out; collapsed, the avatar and an icon. */
function RailPerson({ me, collapsed }: PersonProps) {
  const signOut = useSignOut();
  const { name } = me.principal;
  if (collapsed) {
    return (
      <Stack gap={2} align="center">
        <Avatar name={name} />
        <Button variant="ghost" icon="log-out" accessibilityLabel="Sign out" onPress={signOut} />
      </Stack>
    );
  }
  const roles = staffRoleNames(me)
    .map((role) => role.name)
    .join(", ");
  return (
    <Row gap={3}>
      <Avatar name={name} />
      <Stack gap={0} className="min-w-0 flex-1">
        <Text weight="extrabold" numberOfLines={1}>
          {name}
        </Text>
        {roles ? (
          <Text variant="bodySmall" tone="muted" numberOfLines={2} className="lg:text-sm">
            {roles}
          </Text>
        ) : null}
      </Stack>
      <Button
        variant="ghost"
        size="sm"
        icon="log-out"
        accessibilityLabel="Sign out"
        onPress={signOut}
      />
    </Row>
  );
}

/** The areas of the menu with their counts: gold for people waiting, plain for the person's own notices. */
function menuItems(
  areas: readonly StaffArea[],
  waiting: Readonly<Partial<Record<StaffAreaKey, number>>>,
  unread: number,
): NavRailItem[] {
  const firstOther = areas.find((area) => !WAITING_AREAS.has(area.key))?.key;
  return areas.map(({ key, label, icon, pages }) => ({
    key,
    label,
    icon,
    startsGroup: key === firstOther,
    badge: waiting[key],
    ...(key === "settings" && unread > 0 ? { count: unread } : {}),
    pages: pages?.map((page) => ({ key: page.href, label: page.label })),
  }));
}

/**
 * The admin workspace's menu on windows 768 and wider: the wordmark, the areas the person's roles grant
 * (packages/policy; the server still refuses the rest) with what is waiting on AMPM first, the open
 * area's own pages under it, and the person with sign-out at the foot. It runs the window's height,
 * clear of the status bar, the home indicator and a landscape notch.
 */
export function StaffRail({ me, pathname, collapsed }: StaffRailProps) {
  const insets = useSafeAreaInsets();
  const { open } = useAreaNavigation();
  const waiting = useStaffWaiting(me);
  const unread = useUnreadNoticeCount();
  const areas = me ? staffAreasFor(me) : [];
  const pages = areas.flatMap((area) => area.pages ?? []);
  const go = (target: { readonly href: Href } | undefined) => {
    if (target) open(target.href);
  };
  return (
    <View
      className="on-night flex-1 bg-surface-elevated"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left }}
    >
      <NavRail
        items={menuItems(areas, waiting, unread)}
        activeKey={activeStaffArea(pathname)?.key ?? ""}
        onSelect={(key) => go(areas.find((area) => area.key === key))}
        activePageKey={activeStaffPage(pathname)}
        onSelectPage={(key) => go(pages.find((page) => page.href === key))}
        collapsed={collapsed}
        header={
          <Text variant="wordmark" accessibilityLabel="AMPM">
            {collapsed ? "A" : "AMPM"}
          </Text>
        }
        footer={me ? <RailPerson me={me} collapsed={collapsed} /> : null}
        className="flex-1"
        testID="staff-rail"
      />
    </View>
  );
}
