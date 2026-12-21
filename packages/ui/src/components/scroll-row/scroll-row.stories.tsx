import { View } from "react-native";

import { defineStories } from "../../stories/define";
import { FilterChip } from "../filter-chip";
import { ScrollRow } from "./scroll-row";

const STAGES = ["All", "Waiting on AMPM", "Asked", "Hotel replied", "Proposal", "Your answer"];

const chips = STAGES.map((stage, index) => (
  <FilterChip key={stage} label={stage} selected={index === 0} onPress={() => undefined} />
));

export const stories = defineStories({
  title: "Scroll row",
  stories: [
    {
      name: "Longer than its place: an arrow at the end that hides some",
      render: () => (
        <View className="w-80">
          <ScrollRow accessibilityLabel="Stages">{chips}</ScrollRow>
        </View>
      ),
    },
    {
      name: "Everything fits: no arrow",
      render: () => <ScrollRow accessibilityLabel="Stages">{chips.slice(0, 2)}</ScrollRow>,
    },
  ],
});
