import { useState } from "react";

import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { TimeInput } from "./time-input";

function StartsStory() {
  const [time, setTime] = useState("19:30");
  return (
    <Card tone="paper">
      <TimeInput label="Starts" value={time} onChange={setTime} />
    </Card>
  );
}

export const stories = defineStories({
  title: "TimeInput",
  stories: [
    {
      name: "A time of day",
      description: "Typed as anyone writes it, 7:30 pm or 1930, and read back as 19:30.",
      render: () => <StartsStory />,
    },
    {
      name: "A mistake",
      render: () => (
        <Card tone="paper">
          <TimeInput
            label="Ends"
            value="late"
            onChange={() => undefined}
            errorText="Enter a time, such as 19:30"
          />
        </Card>
      ),
    },
    {
      name: "Disabled",
      render: () => (
        <Card tone="paper">
          <TimeInput label="Ends" value="23:00" onChange={() => undefined} disabled />
        </Card>
      ),
    },
  ],
});
