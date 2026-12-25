import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { Row, Stack } from "../layout";
import { Text } from "../text";
import { FunctionArch } from "./function-arch";
import { FunctionBar } from "./function-bar";
import { FunctionMark } from "./function-mark";

const FUNCTIONS = [
  ["mehendi", "Mehendi"],
  ["haldi", "Haldi"],
  ["sangeet", "Sangeet"],
  ["wedding", "Wedding"],
  ["other", "Reception"],
] as const;

export const stories = defineStories({
  title: "FunctionMark",
  stories: [
    {
      name: "Beside each function's name",
      render: () => (
        <Card tone="paper">
          <Stack gap={3}>
            {FUNCTIONS.map(([key, name]) => (
              <Row key={key} gap={3.5}>
                <FunctionMark of={key} size="lg" />
                <Text weight="bold">{name}</Text>
              </Row>
            ))}
          </Stack>
        </Card>
      ),
    },
    {
      name: "In a list and in a line",
      render: () => (
        <Row gap={4}>
          {FUNCTIONS.map(([key, name]) => (
            <Row key={key} gap={2}>
              <FunctionMark of={key} size="sm" />
              <Text variant="label">{name}</Text>
            </Row>
          ))}
        </Row>
      ),
    },
    {
      name: "Filled arches with the day inside",
      render: () => (
        <Row gap={2.5} align="end">
          {FUNCTIONS.map(([key, name]) => (
            <FunctionArch key={key} of={key} width={81} height={120}>
              <Text variant="bodySmall" tone="primary" weight="semibold">
                Sat
              </Text>
              <Text variant="heading">13</Text>
              <Text variant="bodySmall" tone="primary" weight="bold">
                {name}
              </Text>
            </FunctionArch>
          ))}
        </Row>
      ),
    },
    {
      name: "Bars as long as how many come",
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
