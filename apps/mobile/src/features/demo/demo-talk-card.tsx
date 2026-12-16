import type { DemoContactKind } from "@ampm/core";
import { Button, Card, Row, Stack, Text } from "@ampm/ui";

export interface DemoTalkCardProps {
  /** Opens the Talk to AMPM sheet on this ask. */
  readonly onAsk: (kind: DemoContactKind) => void;
  readonly className?: string | undefined;
}

/**
 * DM-01's Talk to AMPM (Flow 1): the optional 15 to 20 minute call before subscribing, or a question.
 * Peacock glass; the call is the screen's one gold action.
 *
 *   <DemoTalkCard onAsk={setAsking} />
 */
export function DemoTalkCard({ onAsk, className }: DemoTalkCardProps) {
  return (
    <Card tone="peacock" className={className} testID="demo-talk">
      <Stack gap={4}>
        <Stack gap={2}>
          <Text variant="subheading">Talk to AMPM</Text>
          <Text tone="body">
            Book a 15 to 20 minute call about your wedding, or ask a question. Your AMPM contact
            replies, and sets up your subscription when you are ready.
          </Text>
        </Stack>
        <Row gap={2} wrap>
          <Button onPress={() => onAsk("call")} testID="demo-talk-call">
            Request a call
          </Button>
          <Button variant="secondary" onPress={() => onAsk("question")} testID="demo-talk-question">
            Ask a question
          </Button>
        </Row>
      </Stack>
    </Card>
  );
}
