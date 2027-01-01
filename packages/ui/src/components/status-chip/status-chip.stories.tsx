import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { Row, Stack } from "../layout";
import { Text } from "../text";
import { StatusChip } from "./status-chip";

export const stories = defineStories({
  title: "StatusChip",
  stories: [
    {
      name: "Treatments",
      description: "Always an icon and a word; the colour only underlines them.",
      render: () => (
        <Row gap={2} wrap>
          <StatusChip label="Checked 2 Nov" tone="success" />
          <StatusChip label="Asked hotel" tone="warning" />
          <StatusChip label="26 h late" tone="danger" icon="alert-circle" />
          <StatusChip label="Old rate, 14 Jun" tone="neutral" />
          <StatusChip label="Saved" tone="info" icon="heart" />
          <StatusChip label="5-star" tone="brand" icon="star" />
        </Row>
      ),
    },
    {
      name: "Its own icon",
      render: () => (
        <Row gap={2} wrap>
          <StatusChip label="Holds 420" tone="success" icon="users" />
          <StatusChip label="Due 15 Dec" tone="warning" icon="calendar" />
          <StatusChip label="2 blocked" tone="danger" icon="lock" />
          <StatusChip label="Archived" tone="neutral" icon="lock" />
        </Row>
      ),
    },
    {
      name: "A label whose end matters",
      description: "It runs on where it doesn't fit, so the day is never cut.",
      render: () => (
        <Row className="w-40">
          <StatusChip label="Needs your answer by 5 Jan" tone="danger" icon="alert-circle" wraps />
        </Row>
      ),
    },
    {
      name: "Small, for dense rows",
      render: () => (
        <Row gap={2} wrap>
          <StatusChip label="Active" size="sm" tone="success" />
          <StatusChip label="Submitted" size="sm" tone="info" />
          <StatusChip label="Possible duplicate" size="sm" tone="warning" />
          <StatusChip label="Overdue" size="sm" tone="danger" />
          <StatusChip label="Lost" size="sm" tone="neutral" />
          <StatusChip label="Demo requested" size="sm" tone="brand" />
        </Row>
      ),
    },
    {
      name: "In rows on ivory",
      render: () => (
        <Card>
          <Stack gap={3}>
            <Row justify="between" gap={3}>
              <Text variant="label">Raj Niwas Palace</Text>
              <StatusChip label="Proposal shared" tone="success" size="sm" />
            </Row>
            <Row justify="between" gap={3}>
              <Text variant="label">Bagh Mahal Retreat</Text>
              <StatusChip label="Awaiting hotel" tone="warning" size="sm" />
            </Row>
          </Stack>
        </Card>
      ),
    },
  ],
});
