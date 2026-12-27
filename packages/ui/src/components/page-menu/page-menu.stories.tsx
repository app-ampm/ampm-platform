import { useState } from "react";
import { View } from "react-native";

import { defineStories } from "../../stories/define";
import { PageChips } from "./page-chips";
import { PageList, type PageListProps } from "./page-list";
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
  { key: "developer", label: "Developer", group: "For the developer", isApart: true },
];

const WEDDING: PageMenuItem[] = [
  { key: "overview", label: "Overview" },
  { key: "functions", label: "Functions" },
  { key: "budget", label: "Budget", group: "Money" },
  { key: "payments", label: "Payments", group: "Money" },
  { key: "approvals", label: "Approvals", group: "With the family", count: 6 },
  { key: "requests", label: "Requests", group: "With the family", badge: 2 },
];

type OpenListProps = Pick<PageListProps, "place" | "pages" | "parent">;

function OpenList({ place, pages, parent }: OpenListProps) {
  const [open, setOpen] = useState(pages[0]?.key ?? "");
  return (
    <PageList
      place={place}
      parent={parent}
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
    {
      name: "In groups, with one apart",
      render: () => <OpenList place="Settings" pages={SETTINGS} />,
    },
    {
      name: "The pages of one record, with the way back to them all",
      render: () => (
        <OpenList
          place="Ananya and Kabir"
          pages={WEDDING}
          parent={{ label: "All weddings", onPress: () => undefined }}
        />
      ),
    },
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
