import { useState } from "react";

import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { Calendar } from "./calendar";

const NOW = new Date("2026-12-21T06:30:00.000Z");

function OneDay({ earliest }: { readonly earliest?: string }) {
  const [day, setDay] = useState("2026-12-24");
  return (
    <Card tone="paper">
      <Calendar value={day} onSelect={setDay} earliest={earliest} now={NOW} />
    </Card>
  );
}

export const stories = defineStories({
  title: "Calendar",
  stories: [
    { name: "A day", render: () => <OneDay /> },
    {
      name: "From today on",
      description: "Days before the first that can be chosen are struck through.",
      render: () => <OneDay earliest="2026-12-21" />,
    },
  ],
});
