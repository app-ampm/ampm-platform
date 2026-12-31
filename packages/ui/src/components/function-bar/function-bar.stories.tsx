import { defineStories } from "../../stories/define";
import { Stack } from "../layout";
import { Text } from "../text";
import { FunctionBar } from "./function-bar";

const FUNCTIONS = [
  ["mehendi", "Mehendi"],
  ["haldi", "Haldi"],
  ["sangeet", "Sangeet"],
  ["wedding", "Wedding"],
  ["other", "Reception"],
] as const;

export const stories = defineStories({
  title: "FunctionBar",
  stories: [
    {
      name: "As long as how many come",
      render: () => (
        <Stack gap={2}>
          {FUNCTIONS.map(([key, name], index) => (
            <FunctionBar key={key} of={key} share={(index + 1) / FUNCTIONS.length}>
              <Text variant="heading" accessibilityRole="none">
                {(index + 1) * 40}
              </Text>
              <Text weight="bold">{name}</Text>
            </FunctionBar>
          ))}
        </Stack>
      ),
    },
  ],
});
