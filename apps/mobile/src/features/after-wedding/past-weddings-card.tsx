import { usePastWeddings } from "@ampm/api-client";
import { Card, Row, Stack, Text } from "@ampm/ui";

import { AskAmpmButton } from "@/features/chat/ask-ampm-button";

import { whereItWent } from "./after.format";

/**
 * On the home of a client whose wedding they can't open any more (AC-15.7, D-429): where it went, by name, and how to ask
 * AMPM for something of it. Nothing while none is, or while that isn't known: the page is about something else then.
 *
 *   <PastWeddingsCard />
 */
export function PastWeddingsCard() {
  const weddings = usePastWeddings().data?.items ?? [];
  if (weddings.length === 0) return null;
  return (
    <Card padding="none" className="gap-4 p-5 md:px-8 md:py-7" testID="past-weddings">
      {weddings.map(({ id, name, readUntil }) => (
        <Stack key={id} gap={1.5}>
          <Text variant="heading" accessibilityRole="header">
            {name}
          </Text>
          <Text className="text-md">{whereItWent(readUntil)}</Text>
        </Stack>
      ))}
      <Row>
        <AskAmpmButton about={{}} label="Ask AMPM for something of it" />
      </Row>
    </Card>
  );
}
