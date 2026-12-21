import { useState } from "react";
import { View } from "react-native";

import { defineStories } from "../../stories/define";
import { Avatar } from "../avatar";
import { Row, Stack } from "../layout";
import { Text } from "../text";
import { NavRail } from "./nav-rail";
import type { NavRailItem } from "./nav-rail-item";

/** The admin workspace's areas: what is waiting on AMPM first, the rest under the line. */
const AREAS: NavRailItem[] = [
  { key: "home", label: "Home", icon: "home" },
  { key: "chat", label: "Inbox", icon: "messages", badge: 3 },
  { key: "enquiries", label: "Enquiries", icon: "clipboard", badge: 7 },
  {
    key: "leads",
    label: "Leads and clients",
    shortLabel: "Clients",
    icon: "contact",
    startsGroup: true,
    pages: [
      { key: "leads", label: "Leads" },
      { key: "accounts", label: "Client accounts" },
    ],
  },
  { key: "hotels", label: "Hotels", icon: "hotel", count: 212 },
  { key: "weddings", label: "Weddings", icon: "heart", count: 18 },
  { key: "guests", label: "Guests", icon: "users-round" },
  { key: "vendors", label: "Vendors", icon: "truck" },
  { key: "tasks", label: "Tasks and operations", shortLabel: "Tasks", icon: "list-checks" },
  { key: "finance", label: "Finance and reports", shortLabel: "Finance", icon: "rupee" },
  { key: "settings", label: "Settings", icon: "settings" },
];

const noop = () => undefined;

function Person({ compact }: { compact: boolean }) {
  return (
    <Row gap={3}>
      <Avatar name="Eva M." />
      {compact ? null : (
        <Stack gap={0}>
          <Text weight="extrabold">Eva M.</Text>
          <Text variant="bodySmall" tone="muted">
            Super Admin
          </Text>
        </Stack>
      )}
    </Row>
  );
}

/** Press the button under the wordmark to fold the menu and open it again. */
function CollapsibleRail() {
  const [collapsed, setCollapsed] = useState(false);
  const [page, setPage] = useState("leads");
  return (
    <NavRail
      items={AREAS}
      activeKey="leads"
      onSelect={noop}
      activePageKey={page}
      onSelectPage={setPage}
      collapsed={collapsed}
      onToggleCollapsed={() => setCollapsed((value) => !value)}
      header={<Text variant="wordmark">{collapsed ? "A" : "AMPM"}</Text>}
      footer={<Person compact={collapsed} />}
    />
  );
}

export const stories = defineStories({
  title: "Navigation rail",
  stories: [
    {
      name: "The staff menu",
      render: () => (
        <NavRail
          items={AREAS}
          activeKey="home"
          onSelect={noop}
          header={<Text variant="wordmark">AMPM</Text>}
          footer={<Person compact={false} />}
        />
      ),
    },
    {
      name: "An open area with its pages, and the button that folds the menu",
      render: () => <CollapsibleRail />,
    },
    {
      name: "Folded: icons with short names (768–1199)",
      render: () => (
        <NavRail
          items={AREAS}
          activeKey="hotels"
          onSelect={noop}
          collapsed
          onToggleCollapsed={noop}
          header={<Text variant="wordmark">A</Text>}
          footer={<Person compact />}
        />
      ),
    },
    {
      name: "Longer than the window: an arrow at the end that hides some",
      render: () => (
        <View className="h-96">
          <NavRail items={AREAS} activeKey="home" onSelect={noop} className="flex-1" />
        </View>
      ),
    },
  ],
});
