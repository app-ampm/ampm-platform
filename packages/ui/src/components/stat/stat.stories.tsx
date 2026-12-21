import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { Row } from "../layout";
import { Stat } from "./stat";

export const stories = defineStories({
  title: "Stat",
  stories: [
    {
      name: "A count (md, 44)",
      render: () => (
        <Card>
          <Stat label="Live weddings" value={18} caption="3 with functions this week" />
        </Card>
      ),
    },
    {
      name: "A countdown (lg, 64 and up)",
      render: () => (
        <Card>
          <Stat label="Wedding" value={98} caption="days to go" tone="accent" size="lg" />
        </Card>
      ),
    },
    {
      name: "Days left meter",
      render: () => (
        <Card tone="peacock">
          <Stat label="Hotel discovery" value={18} caption="days left, until 5 Dec" size="lg" />
        </Card>
      ),
    },
    {
      name: "Needs you: on gold",
      render: () => (
        <Card tone="gold">
          <Stat label="Availability requests" value={7} caption="2 past response time" />
        </Card>
      ),
    },
    {
      name: "Done total in peacock, centred",
      render: () => (
        <Card>
          <Stat label="Readiness" value="10 / 10" caption="ready" tone="highlight" align="center" />
        </Card>
      ),
    },
    {
      name: "A row of KPIs, no caption",
      render: () => (
        <Row gap={4} wrap>
          <Stat label="Open leads" value={24} />
          <Stat label="Tasks due today" value={12} />
        </Row>
      ),
    },
  ],
});
