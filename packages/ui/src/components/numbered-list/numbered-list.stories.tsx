import { defineStories } from "../../stories/define";
import { NumberedList } from "./numbered-list";

const STEPS = [
  { key: "place", title: "Pick a place", detail: "Udaipur, Jaipur, Goa and three more." },
  { key: "save", title: "Save the hotels you like", detail: "Two or more can be compared." },
  { key: "ask", title: "Ask about your dates" },
] as const;

export const stories = defineStories({
  title: "NumberedList",
  stories: [
    { name: "Three steps to a hotel", render: () => <NumberedList items={STEPS} /> },
    {
      name: "Plain: what happens next, on a card or in a sheet",
      render: () => <NumberedList look="plain" items={STEPS} />,
    },
  ],
});
