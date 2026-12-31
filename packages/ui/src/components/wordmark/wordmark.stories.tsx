import { defineStories } from "../../stories/define";
import { Stack } from "../layout";
import { Wordmark } from "./wordmark";

export const stories = defineStories({
  title: "Wordmark",
  stories: [
    {
      name: "AMPMverse at 26, 30 and 36",
      render: () => (
        <Stack gap={4}>
          <Wordmark className="text-2xl" />
          <Wordmark />
          <Wordmark className="text-4xl" />
        </Stack>
      ),
    },
  ],
});
