import { defineStories } from "../../stories/define";
import { DateFit } from "./date-fit";

const NIGHTS = { from: "2027-11-19", to: "2027-11-21", earliest: "2027-01-01" } as const;

export const stories = defineStories({
  title: "DateFit",
  stories: [
    {
      name: "Three nights that can move by a few days",
      render: () => <DateFit {...NIGHTS} isFlexible />,
    },
    {
      name: "Three nights, and only those",
      render: () => <DateFit {...NIGHTS} isFlexible={false} />,
    },
  ],
});
