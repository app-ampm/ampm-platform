import { View } from "react-native";

import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { Icon } from "../icon";
import { Row, Stack } from "../layout";
import type { SceneName } from "../../lib/scenes";
import { PhotoPlaceholder } from "../photo-placeholder";
import { StatusChip } from "../status-chip";
import { Text } from "../text";
import { ListItem } from "./list-item";

const thumbnail = (scene: SceneName) => (
  <PhotoPlaceholder scene={scene} className="h-10 w-12 rounded-sm" />
);

const SAVED = [
  {
    name: "Raj Niwas Palace",
    place: "Udaipur, Lake Pichola",
    scene: "lake",
    status: "Available",
    tone: "success",
  },
  {
    name: "Bagh Mahal Retreat",
    place: "Udaipur, Fateh Sagar",
    scene: "garden",
    status: "Awaiting hotel",
    tone: "warning",
  },
  {
    name: "Aravalli Lake Resort",
    place: "Udaipur, Badi",
    scene: "aravalli",
    status: "Submitted",
    tone: "info",
  },
] as const;

export const stories = defineStories({
  title: "ListItem",
  stories: [
    {
      name: "My selection: plain rows on paper",
      render: () => (
        <Card tone="paper">
          <Row justify="between" className="pb-2">
            <Text variant="label">My selection</Text>
            <Text variant="label" tone="accent">
              Compare
            </Text>
          </Row>
          {SAVED.map((hotel) => (
            <ListItem
              key={hotel.name}
              tone="plain"
              title={hotel.name}
              subtitle={hotel.place}
              leading={thumbnail(hotel.scene)}
              trailing={<StatusChip label={hotel.status} tone={hotel.tone} size="sm" />}
              onPress={() => undefined}
            />
          ))}
        </Card>
      ),
    },
    {
      name: "Flat rows with chevrons",
      render: () => (
        <Stack gap={2}>
          <ListItem
            title="Programme"
            subtitle="5 functions over 3 days"
            showChevron
            onPress={() => undefined}
          />
          <ListItem
            title="Guests"
            meta="248 of 300 confirmed"
            showChevron
            onPress={() => undefined}
          />
          <ListItem title="Documents" subtitle="Signed links last 15 minutes" />
        </Stack>
      ),
    },
    {
      name: "Enquiry rows with meta",
      render: () => (
        <Stack gap={2}>
          <ListItem
            title="Bagh Mahal Retreat"
            subtitle="Ananya Sharma · 300 guests"
            meta="ENQ-0418 · 12–14 Feb 2027"
            trailing={<StatusChip label="Awaiting hotel" tone="warning" size="sm" />}
            onPress={() => undefined}
          />
          <ListItem
            title="Raj Niwas Palace"
            subtitle="Rohan Mehta · 180 guests"
            meta="ENQ-0416 · 3–5 Mar 2027"
            trailing={<StatusChip label="Proposal shared" tone="success" size="sm" />}
            onPress={() => undefined}
          />
        </Stack>
      ),
    },
    {
      name: "Narrow column, the chip under the text",
      render: () => (
        <ListItem
          tone="plain"
          title="About Lake Pavilion, Udaipur"
          subtitle="Ira & Kunal · Unassigned"
          meta="09:12"
          footer={<StatusChip label="Waiting 3 min" tone="warning" size="sm" />}
          onPress={() => undefined}
        />
      ),
    },
    {
      name: "A sentence on two lines, its time at the top",
      render: () => (
        <ListItem
          tone="plain"
          title="The Lake Pavilion has sent a proposal for your February dates"
          titleLines={2}
          subtitle="Open it to see what it includes."
          trailing={
            <Text variant="caption" tone="muted">
              07:05
            </Text>
          }
          trailingAlign="start"
          onPress={() => undefined}
        />
      ),
    },
    {
      name: "Cards of their own: paper is still to read",
      render: () => (
        <Stack gap={2.5}>
          <ListItem
            tone="paper"
            title="Ritu replied"
            subtitle="Shall I tell the chef six?"
            onPress={() => undefined}
          />
          <ListItem
            tone="night"
            title="Payment received"
            subtitle="Your receipt is in Documents"
            onPress={() => undefined}
          />
        </Stack>
      ),
    },
    {
      name: "Leading icon, static rows",
      render: () => (
        <Stack gap={2}>
          {(
            [
              { icon: "calendar-days", title: "Sangeet", meta: "13 Feb, 19:00" },
              { icon: "map-pin", title: "Lakeside lawn", meta: "Open air, 420 guests" },
            ] as const
          ).map((row) => (
            <ListItem
              key={row.title}
              title={row.title}
              meta={row.meta}
              leading={
                <View className="h-10 w-10 items-center justify-center rounded-full bg-surface">
                  <Icon name={row.icon} tone="muted" />
                </View>
              }
            />
          ))}
        </Stack>
      ),
    },
  ],
});
