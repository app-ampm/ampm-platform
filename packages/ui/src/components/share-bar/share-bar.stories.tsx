import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { ShareBar } from "./share-bar";

const PARTS = [
  { key: "paid", value: 50, tone: "highlight", label: "Paid, 37%" },
  { key: "due", value: 12.5, tone: "brand", label: "Due now, 9%" },
  { key: "approved", value: 46.9, tone: "quiet", label: "Approved, 35%" },
  { key: "open", value: 24.6, tone: "empty", label: "Not decided, 19%" },
] as const;

export const stories = defineStories({
  title: "Share bar",
  stories: [
    { name: "A budget in its parts", render: () => <ShareBar parts={PARTS} /> },
    {
      name: "On a card, one part very small",
      render: () => (
        <Card tone="night">
          <ShareBar
            parts={[
              { key: "paid", value: 0.2, tone: "highlight", label: "Paid, a little" },
              { key: "open", value: 99.8, tone: "empty", label: "Not decided, the rest" },
            ]}
          />
        </Card>
      ),
    },
    {
      name: "Short words, in one line on a phone too",
      render: () => (
        <ShareBar
          hasShortWords
          parts={[
            { key: "yes", value: 251, tone: "highlight", label: "251 yes" },
            { key: "no", value: 17, tone: "quiet", label: "17 no" },
            { key: "waiting", value: 74, tone: "brand", label: "74 to reply" },
          ]}
        />
      ),
    },
  ],
});
