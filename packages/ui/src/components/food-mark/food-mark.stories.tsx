import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { Row, Stack } from "../layout";
import { Text } from "../text";
import { FoodMark } from "./food-mark";

const DISHES = [
  ["veg", "Paneer tikka"],
  ["non_veg", "Laal maas tart"],
] as const;

const Dishes = () => (
  <Stack gap={3}>
    {DISHES.map(([food, name]) => (
      <Row key={food} gap={3}>
        <FoodMark of={food} />
        <Text weight="bold">{name}</Text>
      </Row>
    ))}
  </Stack>
);

export const stories = defineStories({
  title: "FoodMark",
  stories: [
    {
      name: "Beside each dish, on paper",
      render: () => (
        <Card tone="paper">
          <Dishes />
        </Card>
      ),
    },
    { name: "On the page itself", render: () => <Dishes /> },
  ],
});
