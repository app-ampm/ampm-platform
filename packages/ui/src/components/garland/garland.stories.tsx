import { useState } from "react";

import { defineStories } from "../../stories/define";
import { Button } from "../button";
import { Card } from "../card";
import { Stack } from "../layout";
import { Garland } from "./garland";

function DropAFlower() {
  const [done, setDone] = useState(2);
  return (
    <Stack gap={4}>
      <Garland steps={5} done={done} label="Decisions" />
      <Button size="sm" variant="secondary" onPress={() => setDone((now) => (now + 1) % 6)}>
        Finish the next one
      </Button>
    </Stack>
  );
}

export const stories = defineStories({
  title: "Garland",
  stories: [
    { name: "Three of seven done", render: () => <Garland steps={7} done={3} label="Reply" /> },
    {
      name: "On paper",
      render: () => (
        <Card tone="paper">
          <Garland steps={5} done={2} on="paper" label="Your enquiry" />
        </Card>
      ),
    },
    { name: "A flower drops when a step is done", render: () => <DropAFlower /> },
    { name: "More than ten steps: a bar", render: () => <Garland steps={14} done={9} /> },
  ],
});
