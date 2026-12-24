import { defineStories } from "../../stories/define";
import { Row, Stack } from "../layout";
import { Text } from "../text";
import { ProgressBar } from "./progress-bar";

export const stories = defineStories({
  title: "Progress bar",
  stories: [
    {
      name: "Readiness",
      render: () => (
        <Stack gap={2}>
          <Row justify="between">
            <Text variant="label">Readiness, Sangeet</Text>
            <Text variant="data">8 / 10</Text>
          </Row>
          <ProgressBar value={0.8} label="Readiness, Sangeet" />
        </Stack>
      ),
    },
    {
      name: "Sizes: sm 6, md 8, lg 10, xl 18",
      render: () => (
        <Stack gap={3}>
          <ProgressBar value={0.35} size="sm" label="Small" />
          <ProgressBar value={0.6} size="md" label="Medium" />
          <ProgressBar value={0.85} size="lg" label="Large" />
          <ProgressBar value={0.5} size="xl" label="Largest" />
        </Stack>
      ),
    },
    {
      name: "Gold: a countdown",
      render: () => (
        <Stack gap={2}>
          <Row justify="between">
            <Text variant="label">Hotel discovery</Text>
            <Text variant="data" tone="accent">
              12 days left
            </Text>
          </Row>
          <ProgressBar value={12 / 30} tone="brand" label="Days left" valueText="12 days left" />
        </Stack>
      ),
    },
    {
      name: "Quiet: falls short of what is needed",
      render: () => (
        <ProgressBar
          value={180 / 420}
          tone="quiet"
          label="Zenana Courtyard"
          valueText="Holds 180"
        />
      ),
    },
    {
      name: "With a mark: agreed, against what was planned",
      render: () => (
        <ProgressBar
          value={0.33}
          mark={0.56}
          size="xl"
          label="Décor"
          valueText="A third agreed, a little over half planned"
        />
      ),
    },
    {
      name: "Segmented: the RSVP wizard",
      render: () => (
        <Stack gap={2}>
          <ProgressBar value={3 / 7} steps={7} size="sm" label="RSVP" />
          <Text variant="caption">Step 3 of 7, Kapoor household</Text>
        </Stack>
      ),
    },
    {
      name: "Empty and complete",
      render: () => (
        <Stack gap={3}>
          <ProgressBar value={0} label="Not started" />
          <ProgressBar value={1} label="Complete" />
          <ProgressBar value={1} steps={4} label="All steps done" />
        </Stack>
      ),
    },
  ],
});
