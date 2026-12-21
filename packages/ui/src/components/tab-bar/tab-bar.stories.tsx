import { useState } from "react";
import { View } from "react-native";

import { defineStories } from "../../stories/define";
import { Text } from "../text";
import { TabBar } from "./tab-bar";
import type { TabBarItem } from "./tab-bar-item";

const SUBSCRIBER: TabBarItem[] = [
  { key: "home", label: "Home", icon: "home" },
  { key: "hotels", label: "Hotels", icon: "hotel" },
  { key: "enquiries", label: "Enquiries", icon: "clipboard", badge: 1 },
  { key: "wedding", label: "Wedding", icon: "heart", locked: true },
  { key: "more", label: "More", icon: "menu" },
];

const APPOINTED: TabBarItem[] = [
  { key: "home", label: "Home", icon: "home" },
  { key: "hotels", label: "Hotels", icon: "hotel" },
  { key: "wedding", label: "Wedding", icon: "heart" },
  { key: "approvals", label: "Approvals", icon: "stamp", badge: 4 },
  { key: "more", label: "More", icon: "menu" },
];

const TEAM: TabBarItem[] = [
  { key: "home", label: "Home", icon: "home" },
  { key: "chat", label: "Inbox", icon: "messages", badge: 3 },
  { key: "enquiries", label: "Enquiries", icon: "clipboard", badge: 7 },
  { key: "leads", label: "Clients", icon: "contact" },
  { key: "more", label: "More", icon: "menu" },
];

const noop = () => undefined;

/** Press the tabs to move the peacock pill. */
function InteractiveTabBar() {
  const [active, setActive] = useState("home");
  return (
    <View className="gap-3">
      <TabBar items={APPOINTED} activeKey={active} onSelect={setActive} docked={false} />
      <Text variant="caption">{`Showing: ${active}`}</Text>
    </View>
  );
}

export const stories = defineStories({
  title: "Tab bar",
  stories: [
    {
      name: "Client app: subscriber, an enquiry to answer, Wedding locked",
      render: () => <TabBar items={SUBSCRIBER} activeKey="home" onSelect={noop} docked={false} />,
    },
    {
      name: "Client app: appointed, two approvals waiting",
      render: () => (
        <TabBar items={APPOINTED} activeKey="approvals" onSelect={noop} docked={false} />
      ),
    },
    {
      name: "Team app: the first four areas, then More",
      render: () => <TabBar items={TEAM} activeKey="chat" onSelect={noop} docked={false} />,
    },
    {
      name: "Interactive",
      render: () => <InteractiveTabBar />,
    },
    {
      name: "Docked over a screen",
      render: () => (
        <View className="h-48 overflow-hidden rounded-lg bg-surface">
          <Text className="p-4">Screen content scrolls under the bar.</Text>
          <TabBar items={TEAM} activeKey="leads" onSelect={noop} />
        </View>
      ),
    },
  ],
});
