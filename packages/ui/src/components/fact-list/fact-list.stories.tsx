import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { FactList, type FactListItem } from "./fact-list";

const CHANGES: readonly FactListItem[] = [
  { key: "rooms", label: "Rooms", title: "Fewer than version 1", detail: "80 instead of 85" },
  { key: "lawn", label: "Lawn", title: "Added for the sangeet" },
  { key: "hold", label: "Hold", title: "Five more days to decide", detail: "Until 20 November" },
];

export const stories = defineStories({
  title: "FactList",
  stories: [
    {
      name: "On paper",
      description: "Each fact beside what it is about; a rule between them.",
      render: () => (
        <Card tone="paper">
          <FactList items={CHANGES} />
        </Card>
      ),
    },
    {
      name: "On night",
      render: () => (
        <Card>
          <FactList items={CHANGES} />
        </Card>
      ),
    },
  ],
});
