import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { Select } from "../select";
import { ChoiceRow } from "./choice-row";

const noop = () => {};
const PLACES = [
  { value: "udaipur", label: "Udaipur", description: "46 hotels" },
  { value: "jaipur", label: "Jaipur", description: "38 hotels" },
] as const;

export const stories = defineStories({
  title: "ChoiceRow",
  stories: [
    {
      name: "row, in a phone's search card",
      render: () => (
        <Card tone="ivory" padding="none" className="flex-row flex-wrap p-2">
          <Select look="row" label="Where" value="udaipur" options={PLACES} onChange={noop} />
          <ChoiceRow label="Nights" value="12 to 14 February 2027" onPress={noop} />
          <ChoiceRow label="Guests" value="About 300" onPress={noop} />
        </Card>
      ),
    },
    {
      name: "bar, in a desk's search bar",
      render: () => (
        <Card tone="ivory" padding="none" className="flex-row items-center p-2">
          <ChoiceRow look="bar" label="Where" value="Udaipur" onPress={noop} />
          <ChoiceRow look="bar" label="Nights" value="12 to 14 February 2027" onPress={noop} />
          <ChoiceRow look="bar" label="Guests" value="About 300" onPress={noop} />
        </Card>
      ),
    },
  ],
});
