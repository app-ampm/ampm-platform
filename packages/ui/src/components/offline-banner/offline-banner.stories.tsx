import { defineStories } from "../../stories/define";
import { Card } from "../card";
import { Stack } from "../layout";
import { Text } from "../text";
import { OfflineBanner } from "./offline-banner";

const noop = () => undefined;

export const stories = defineStories({
  title: "OfflineBanner",
  stories: [
    {
      name: "Updates queued",
      description: "A paper pill: the screen keeps working and the queue syncs later.",
      render: () => <OfflineBanner queuedCount={3} />,
    },
    { name: "One update queued", render: () => <OfflineBanner queuedCount={1} /> },
    { name: "Nothing queued yet", render: () => <OfflineBanner /> },
    {
      name: "One line, over the whole app",
      render: () => <OfflineBanner title="No signal. What’s open stays open." description="" />,
    },
    {
      name: "With retry",
      render: () => <OfflineBanner queuedCount={3} onRetry={noop} retryLabel="Sync now" />,
    },
    {
      name: "Full width on a screen",
      render: () => (
        <Stack gap={3}>
          <OfflineBanner queuedCount={3} onRetry={noop} className="self-stretch" />
          <Text variant="title">Live console</Text>
        </Stack>
      ),
    },
    {
      name: "Inside a panel",
      render: () => (
        <Card className="gap-3">
          <Text variant="heading">Sangeet, cue sheet</Text>
          <OfflineBanner queuedCount={2} description="Nothing is lost." />
        </Card>
      ),
    },
  ],
});
