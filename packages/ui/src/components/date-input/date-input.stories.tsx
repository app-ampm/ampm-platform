import { useState } from "react";

import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { DateInput } from "./date-input";

function FirstNightStory({ look }: { readonly look?: "row" }) {
  const [day, setDay] = useState("2027-02-12");
  return (
    <Card tone="paper">
      <DateInput label="First night" value={day} onChange={setDay} look={look} />
    </Card>
  );
}

export const stories = defineStories({
  title: "DateInput",
  stories: [
    {
      name: "A day",
      description:
        "Chosen from its calendar or typed as anyone writes it, and read back as 12 Feb 2027.",
      render: () => <FirstNightStory />,
    },
    {
      name: "A row of a phone's card",
      render: () => <FirstNightStory look="row" />,
    },
    {
      name: "A mistake",
      render: () => (
        <Card tone="paper">
          <DateInput
            label="Last night"
            value="2027-02-31"
            onChange={() => undefined}
            errorText="Enter a real date, like 2027-02-14."
          />
        </Card>
      ),
    },
    {
      name: "Disabled",
      render: () => (
        <Card tone="paper">
          <DateInput label="Last night" value="2027-02-14" onChange={() => undefined} disabled />
        </Card>
      ),
    },
  ],
});
