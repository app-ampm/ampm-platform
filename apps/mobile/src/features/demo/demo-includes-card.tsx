import type { IconName } from "@ampm/ui";
import { Card, Icon, Row, Stack, Text } from "@ampm/ui";

interface Line {
  readonly icon: IconName;
  readonly text: string;
}

/** What the demo opens (Q3): real hotels, indicative prices, a shortlist, and AMPM on hand. */
const INCLUDED: readonly Line[] = [
  { icon: "hotel", text: "Real wedding hotels in a few destinations, with indicative prices" },
  { icon: "heart", text: "Save the hotels you like and compare them side by side" },
  { icon: "message", text: "Talk to AMPM: ask a question or book a short call" },
];

/** What waits for the subscription (permission-matrix §6: the demo set only). */
const NOT_INCLUDED: readonly Line[] = [
  { icon: "lock", text: "Every hotel AMPM works with, and their full rate cards" },
  { icon: "lock", text: "AMPM's help finding and booking your hotel" },
];

function Lines({ lines, testID }: { lines: readonly Line[]; testID: string }) {
  return (
    <Stack gap={2.5} testID={testID}>
      {lines.map((line) => (
        <Row key={line.text} gap={3} align="start">
          <Icon name={line.icon} tone="body" size="sm" />
          <Text tone="body" className="flex-1">
            {line.text}
          </Text>
        </Row>
      ))}
    </Stack>
  );
}

/**
 * DM-01's landing card: what the demo includes and what waits for the subscription, so a prospect
 * knows the hotels they see are a sample. Gold glass: the demo's own panel.
 *
 *   <DemoIncludesCard />
 */
export function DemoIncludesCard({ className }: { readonly className?: string | undefined }) {
  return (
    <Card tone="gold" className={className} testID="demo-includes">
      <Stack gap={4}>
        <Text variant="subheading">What's in the demo</Text>
        <Lines lines={INCLUDED} testID="demo-included" />
        <Text variant="label" tone="body">
          With a subscription
        </Text>
        <Lines lines={NOT_INCLUDED} testID="demo-not-included" />
      </Stack>
    </Card>
  );
}
