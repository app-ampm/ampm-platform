import { View } from "react-native";

import { defineStories } from "../../stories/define";
import { Stack } from "../layout";
import { Text } from "./text";
import { SAMPLE_AMOUNTS } from "../../stories/fixtures/sample-amounts";

export const stories = defineStories({
  title: "Text",
  stories: [
    {
      name: "Rozha One: headlines, names, big numbers",
      render: () => (
        <Stack gap={2}>
          <Text variant="display">Palaces</Text>
          <Text variant="title">Find your venue</Text>
          <Text variant="heading">Raj Niwas Palace</Text>
          <Text variant="stat" tone="accent">
            18
          </Text>
        </Stack>
      ),
    },
    {
      name: "Gilda Display: the wordmark and quotes",
      render: () => (
        <Stack gap={2}>
          <Text variant="wordmark">AMPM</Text>
          <Text variant="quote">“They had the rain plan ready before we asked.”</Text>
        </Stack>
      ),
    },
    {
      name: "Manrope: everything read or pressed",
      render: () => (
        <Stack gap={2}>
          <Text variant="eyebrow">Total discovery</Text>
          <Text variant="subheading">Subheading 16</Text>
          <Text>Body: the wedding of Priya and Arjun, 14 February 2027.</Text>
          <Text variant="bodySmall">Body small 14</Text>
          <Text variant="label">Label 14</Text>
          <Text variant="caption">Caption 13</Text>
          <Text variant="data">{`${SAMPLE_AMOUNTS.weddingBudget} · 12–14 Feb 2027`}</Text>
        </Stack>
      ),
    },
    {
      name: "One emphasised word",
      description: "At most one in a heading: gold on night, deep peacock on paper.",
      render: () => (
        <Text variant="title">
          Find your{" "}
          <Text variant="title" tone="accent" accessibilityRole="none">
            palace.
          </Text>
        </Text>
      ),
    },
    {
      name: "Tones",
      render: () => (
        <Stack gap={1}>
          <Text tone="primary">Primary: headings and values</Text>
          <Text tone="body">Body: running text</Text>
          <Text tone="muted">Muted: labels and metadata</Text>
          <Text tone="disabled">Disabled 45</Text>
          <Text tone="accent" weight="bold">
            Accent: links and the emphasised word
          </Text>
          <Text tone="alert" weight="bold">
            Alert: late, refused or wrong
          </Text>
        </Stack>
      ),
    },
    {
      name: "On fills, and peacock at display size",
      description: "Small text on gold or peacock is midnight; peacock text only from 24 up.",
      render: () => (
        <Stack gap={2} align="start">
          <View className="rounded-full bg-brand px-4 py-2">
            <Text variant="label" tone="onBrand">
              Midnight on gold
            </Text>
          </View>
          <View className="rounded-full bg-highlight px-4 py-2">
            <Text variant="label" tone="onHighlight">
              On peacock
            </Text>
          </View>
          <Text variant="heading" tone="highlight">
            Verified
          </Text>
        </Stack>
      ),
    },
    {
      name: "Manrope weights",
      render: () => (
        <Stack gap={1}>
          <Text weight="normal">Normal 400</Text>
          <Text weight="medium">Medium 500</Text>
          <Text weight="semibold">Semibold 600</Text>
          <Text weight="bold">Bold 700</Text>
          <Text weight="extrabold">Extrabold 800</Text>
        </Stack>
      ),
    },
    {
      name: "A greeting in Devanagari",
      description: "Devanagari greetings only, never interface text.",
      render: () => (
        <Text variant="greeting" tone="accent">
          शुभ विवाह
        </Text>
      ),
    },
  ],
});
