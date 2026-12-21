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
        <Card tone="paper" padding="sm" className="gap-1">
          <Select
            look="row"
            label="Place"
            leadingIcon="map-pin"
            value="udaipur"
            options={PLACES}
            onChange={noop}
          />
          <ChoiceRow icon="calendar" label="Dates" value="12–14 Feb 2027" onPress={noop} />
          <ChoiceRow icon="users" label="Guests" value="About 300" onPress={noop} />
        </Card>
      ),
    },
    {
      name: "bar, in a desk's search bar",
      render: () => (
        <Card tone="paper" padding="none" className="flex-row items-center p-2">
          <ChoiceRow look="bar" icon="map-pin" label="Place" value="Udaipur" onPress={noop} />
          <ChoiceRow
            look="bar"
            icon="calendar"
            label="Dates"
            value="12–14 Feb 2027"
            onPress={noop}
          />
          <ChoiceRow look="bar" icon="users" label="Guests" value="About 300" onPress={noop} />
        </Card>
      ),
    },
  ],
});
