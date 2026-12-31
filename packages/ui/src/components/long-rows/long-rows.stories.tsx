import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { ListItem } from "../list-item";
import { LongRows } from "./long-rows";

const GUESTS = Array.from({ length: 200 }, (_, index) => `Guest ${index + 1}`);

export const stories = defineStories({
  title: "Long rows",
  stories: [
    {
      name: "Two hundred rows, those near the window drawn",
      render: () => (
        <Card tone="paper" padding="none" className="px-4.5 py-2">
          <LongRows
            rows={GUESTS}
            keyExtractor={(guest) => guest}
            renderRow={(guest, index) => (
              <ListItem tone="plain" title={guest} className={index === 0 ? "border-t-0" : ""} />
            )}
          />
        </Card>
      ),
    },
  ],
});
