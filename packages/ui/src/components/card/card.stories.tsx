import { defineStories } from "../../stories/define";
import { Row, Stack } from "../layout";
import { StatusChip } from "../status-chip";
import { Text } from "../text";
import { Card } from "./card";

export const stories = defineStories({
  title: "Card",
  stories: [
    {
      name: "A panel (default)",
      render: () => (
        <Card>
          <Text variant="bodySmall">Udaipur, Lake Pichola</Text>
          <Text variant="heading">Raj Niwas Palace</Text>
          <Text tone="muted">420 guests, 80 rooms, 4 venues</Text>
        </Card>
      ),
    },
    {
      name: "Ivory: the one thing to act on",
      render: () => (
        <Card tone="ivory" className="gap-2">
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
      name: "Gold: the one main number of a screen",
      render: () => (
        <Card tone="figure">
          <Text variant="stat">43 days</Text>
          <Text tone="muted">until the Mehendi, on 12 February</Text>
        </Card>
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
