import { defineStories } from "../../stories/define";
import { Row, Stack } from "../layout";
import { StatusChip } from "../status-chip";
import { Text } from "../text";
import { Card } from "./card";

const FUNCTIONS = [
  { tone: "mehendi", name: "Mehendi", when: "Friday 12 Feb, 11:00" },
  { tone: "haldi", name: "Haldi", when: "Saturday 13 Feb, 10:00" },
  { tone: "sangeet", name: "Sangeet", when: "Saturday 13 Feb, 19:00" },
  { tone: "wedding", name: "Wedding", when: "Sunday 14 Feb, 18:30" },
] as const;

export const stories = defineStories({
  title: "Card",
  stories: [
    {
      name: "Night (default): what you pass through",
      render: () => (
        <Card>
          <Text variant="bodySmall">Udaipur, Lake Pichola</Text>
          <Text variant="heading">Raj Niwas Palace</Text>
          <Text tone="muted">420 guests, 80 rooms, 4 venues</Text>
        </Card>
      ),
    },
    {
      name: "Paper: what you read or decide on",
      render: () => (
        <Card tone="paper" className="gap-2">
          <Text variant="heading">Raj Niwas Palace</Text>
          <Text tone="muted">420 guests, 80 rooms, 4 venues</Text>
          <Row gap={2} wrap>
            <StatusChip label="Checked 2 Nov" tone="success" />
            <StatusChip label="Asked hotel" tone="warning" />
          </Row>
          <Text tone="accent" weight="bold">
            See the rooms
          </Text>
        </Card>
      ),
    },
    {
      name: "Gold needs you, deep peacock is settled",
      render: () => (
        <Stack gap={3}>
          <Card tone="gold">
            <Text variant="heading">Two answers due today</Text>
            <Text tone="muted">Sangeet décor and the welcome dinner</Text>
          </Card>
          <Card tone="peacock">
            <Text variant="heading">The hall is yours</Text>
            <Text tone="muted">Confirmed on 2 Nov</Text>
          </Card>
        </Stack>
      ),
    },
    {
      name: "The four functions, always with the name",
      render: () => (
        <Stack gap={2}>
          {FUNCTIONS.map(({ tone, name, when }) => (
            <Card key={tone} tone={tone} padding="sm">
              <Text variant="heading">{name}</Text>
              <Text variant="bodySmall">{when}</Text>
            </Card>
          ))}
        </Stack>
      ),
    },
    {
      name: "Flat cards nested in a panel",
      render: () => (
        <Card padding="sm">
          <Stack gap={2}>
            <Text variant="label">My selection</Text>
            <Card tone="flat" padding="sm">
              <Text variant="label">Raj Niwas Palace</Text>
            </Card>
            <Card tone="flat" padding="sm">
              <Text variant="label">Bagh Mahal Retreat</Text>
            </Card>
          </Stack>
        </Card>
      ),
    },
    {
      name: "Internal (staff screens only)",
      render: () => (
        <Card tone="internal" padding="sm">
          <Text variant="bodySmall">
            GM is away until Monday; a rack-rate discount is possible.
          </Text>
        </Card>
      ),
    },
    {
      name: "Padding sm, md, lg",
      render: () => (
        <Row gap={2} align="start">
          {(["sm", "md", "lg"] as const).map((padding) => (
            <Card key={padding} padding={padding} className="flex-1">
              <Text variant="data">{padding}</Text>
            </Card>
          ))}
        </Row>
      ),
    },
    {
      name: "Pressable: hover, pressed, focus",
      render: () => (
        <Stack gap={3}>
          <Card onPress={() => undefined} accessibilityLabel="Open the Raj Niwas Palace record">
            <Stack gap={2}>
              <Text variant="heading">Raj Niwas Palace</Text>
              <StatusChip label="Verified" tone="success" />
            </Stack>
          </Card>
          <Card tone="flat" padding="sm" onPress={() => undefined}>
            <Text variant="label">Aravalli Lake Resort</Text>
          </Card>
        </Stack>
      ),
    },
  ],
});
