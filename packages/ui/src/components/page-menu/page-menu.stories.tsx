import { useState } from "react";
import { View } from "react-native";

import { defineStories } from "../../stories/define";
import { PageChips } from "./page-chips";
import { PageList } from "./page-list";
import type { PageMenuItem } from "./page-menu.types";

const INBOX: PageMenuItem[] = [
  { key: "chats", label: "Chats", badge: 5 },
  { key: "enquiries", label: "Enquiries", badge: 7 },
  { key: "requests", label: "Families’ requests" },
];

const SETTINGS: PageMenuItem[] = [
  { key: "account", label: "Your account", group: "You" },
  { key: "notices", label: "Notifications", group: "You", count: 3 },
  { key: "people", label: "People", group: "Your team" },
  { key: "roles", label: "Roles", group: "Your team" },
  { key: "rules", label: "Rules", group: "How AMPM works" },
  { key: "plans", label: "Plans and demo", group: "How AMPM works" },
  { key: "lists", label: "Lists", group: "How AMPM works" },
];

function OpenList({ place, pages }: { place: string; pages: readonly PageMenuItem[] }) {
  const [open, setOpen] = useState(pages[0]?.key ?? "");
  return (
    <PageList
      place={place}
      pages={pages}
      activeKey={open}
      onSelect={setOpen}
      onHide={() => undefined}
    />
  );
}

function OpenRow({ place, pages }: { place: string; pages: readonly PageMenuItem[] }) {
  const [open, setOpen] = useState(pages[0]?.key ?? "");
  return <PageChips place={place} pages={pages} activeKey={open} onSelect={setOpen} />;
}

export const stories = defineStories({
  title: "Pages of a place",
  stories: [
    {
      name: "The list beside the menu, on a wide window",
      render: () => <OpenList place="Inbox" pages={INBOX} />,
    },
    { name: "In groups", render: () => <OpenList place="Settings" pages={SETTINGS} /> },
    {
      name: "Longer than the window: an arrow at the end that hides some",
      render: () => (
        <View className="h-64">
          <OpenList place="Settings" pages={SETTINGS} />
        </View>
      ),
    },
    {
      name: "The row on top, on a phone",
      render: () => (
        <View className="w-80">
          <OpenRow place="Inbox" pages={INBOX} />
        </View>
      ),
    },
  ],
});
