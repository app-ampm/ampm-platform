import { useState } from "react";

import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { Rating } from "./rating";
import { RatingInput } from "./rating-input";

function Asked({ starts, errorText }: { starts: number | null; errorText?: string }) {
  const [value, setValue] = useState(starts);
  return (
    <Card tone="paper">
      <RatingInput
        label="How did we do?"
        on="paper"
        value={value}
        onChange={setValue}
        errorText={value === null ? errorText : undefined}
      />
    </Card>
  );
}

export const stories = defineStories({
  title: "Rating",
  stories: [
    { name: "To give, four of five", render: () => <Asked starts={4} /> },
    {
      name: "None given, and one has to be",
      render: () => <Asked starts={null} errorText="Choose one to five" />,
    },
    { name: "Given, at night", render: () => <Rating value={3} /> },
  ],
});
