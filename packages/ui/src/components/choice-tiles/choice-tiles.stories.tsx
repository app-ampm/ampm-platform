import { useState } from "react";

import { defineStories } from "../../stories/define";
import { ChoiceTiles, type ChoiceTile } from "./choice-tiles";

const ABOUT: readonly ChoiceTile<string>[] = [
  { value: "guest", label: "Guest", icon: "user" },
  { value: "vendor", label: "Vendor", icon: "truck" },
  { value: "venue", label: "Venue", icon: "landmark" },
];
const HOW_BAD: readonly ChoiceTile<string>[] = [
  { value: "low", label: "Low", hint: "Log it" },
  { value: "medium", label: "Medium", hint: "Fix it soon" },
  { value: "high", label: "High", hint: "Can’t wait" },
  { value: "critical", label: "Critical", hint: "Danger" },
];

function Chosen({ tiles, starts }: { tiles: typeof ABOUT; starts: string | null }) {
  const [value, setValue] = useState(starts);
  return (
    <ChoiceTiles
      label={tiles === ABOUT ? "What is it about?" : "How bad is it?"}
      columns={{ base: tiles.length, md: tiles.length, lg: tiles.length }}
      tiles={tiles}
      value={value}
      onChange={setValue}
    />
  );
}

export const stories = defineStories({
  title: "ChoiceTiles",
  stories: [
    { name: "With a drawing", render: () => <Chosen tiles={ABOUT} starts="venue" /> },
    { name: "With a line under each", render: () => <Chosen tiles={HOW_BAD} starts="medium" /> },
    {
      name: "Nothing chosen, and it has to be",
      render: () => (
        <ChoiceTiles
          label="What is it about?"
          required
          columns={{ base: 3, md: 3, lg: 3 }}
          tiles={ABOUT}
          value={null}
          onChange={() => undefined}
          errorText="Choose what it is about"
        />
      ),
    },
  ],
});
