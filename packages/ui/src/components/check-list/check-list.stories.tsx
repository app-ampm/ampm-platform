import { defineStories } from "../../stories/define";
import { CheckList } from "./check-list";

export const stories = defineStories({
  title: "CheckList",
  stories: [
    {
      name: "what a plan opens",
      render: () => (
        <CheckList
          size="lg"
          items={["Every hotel we’ve checked, with full rates", "Compare hotels side by side"]}
        />
      ),
    },
    {
      name: "what is not in the demo",
      render: () => <CheckList icon="lock" items={["Every other hotel", "Real weddings"]} />,
    },
  ],
});
