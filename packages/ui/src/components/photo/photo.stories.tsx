import { View } from "react-native";

import { PHOTO_NAMES } from "../../lib/photos";
import { defineStories } from "../../stories/define";
import { Row, Stack } from "../layout";
import { Text } from "../text";
import { Photo } from "./photo";
import { PhotoHero } from "./photo-hero";
import { PhotoPanel } from "./photo-panel";

export const stories = defineStories({
  title: "Photo",
  stories: [
    {
      name: "Every photograph, held on what it is about",
      description: "Samples until AMPM has its own (assets/photos/README.md).",
      render: () => (
        <Row gap={3} wrap align="start">
          {PHOTO_NAMES.map((name) => (
            <Stack key={name} gap={1}>
              <Photo name={name} className="h-32 w-48 rounded" />
              <Text variant="caption">{name}</Text>
            </Stack>
          ))}
        </Row>
      ),
    },
    {
      name: "PhotoHero: words on the dark foot",
      render: () => (
        <PhotoHero photo="mandap" fade="home" className="min-h-96 rounded-lg p-6">
          <Text variant="display" accessibilityRole="none">
            Ananya and Kabir
          </Text>
          <Text>12 to 14 February 2027, Raj Niwas Palace</Text>
        </PhotoHero>
      ),
    },
    {
      name: "A card's name on its picture",
      render: () => (
        <View className="h-52 w-72 justify-end overflow-hidden rounded p-4">
          <Photo name="lake" fade="card" className="absolute inset-0" />
          <Text variant="heading" accessibilityRole="none">
            Udaipur
          </Text>
        </View>
      ),
    },
    {
      name: "PhotoPanel: no photograph of its own yet",
      description: "A hotel, a vendor or a design never shows a sample.",
      render: () => (
        <Row gap={3} align="end">
          <PhotoPanel name="Raj Niwas Palace" className="h-40 w-64 rounded" />
          <PhotoPanel name="The Leela Palace" isSmall className="h-12 w-14 rounded" />
        </Row>
      ),
    },
  ],
});
