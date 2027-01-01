import { View } from "react-native";

import { defineStories } from "../../stories/define";
import { Stack } from "../layout";
import { Text } from "../text";
import { VenueScale, VenueScaleKey } from "./venue-scale";

const VENUES = [
  { id: "lawn", name: "Lakeside Lawn", lengthM: 45, widthM: 28, isOpenAir: true, tables: 35 },
  { id: "hall", name: "Darbar Hall", lengthM: 32, widthM: 20, isOpenAir: false, tables: 42 },
  { id: "court", name: "Zenana Courtyard", lengthM: 22, widthM: 16, isOpenAir: true, tables: 18 },
  { id: "roof", name: "Rooftop Terrace", lengthM: 24, widthM: 10, isOpenAir: true, tables: 12 },
] as const;

const words = ({ name, lengthM, widthM }: (typeof VENUES)[number]) => (
  <View>
    <Text variant="heading" accessibilityRole="none">
      {name}
    </Text>
    <Text variant="bodySmall">{`${lengthM} × ${widthM} m`}</Text>
  </View>
);

export const stories = defineStories({
  title: "VenueScale",
  stories: [
    {
      name: "Four venues at one scale, for 260 guests",
      description:
        "Solid walls indoors, a dashed line in the open air, a gold circle for each table they need.",
      render: () => (
        <Stack gap={6}>
          <VenueScaleKey hasGuests />
          <VenueScale venues={VENUES} guests={260} renderWords={words} />
        </Stack>
      ),
    },
    {
      name: "Nobody has said how many are coming",
      render: () => (
        <Stack gap={6}>
          <VenueScaleKey hasGuests={false} />
          <VenueScale venues={VENUES.slice(0, 2)} guests={null} renderWords={words} />
        </Stack>
      ),
    },
  ],
});
