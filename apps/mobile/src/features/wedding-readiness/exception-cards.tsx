import { Button, Card, FactList, Stack, Text } from "@ampm/ui";

import type { CheckOfFunction } from "./exception-form";
import { exceptionFacts } from "./readiness.format";

export interface ExceptionCardsProps {
  readonly asked: readonly CheckOfFunction[];
  readonly onAnswer: (target: CheckOfFunction) => void;
  readonly now: Date;
}

/**
 * What waits for a Super Admin's answer, over everything else on the page (Admin-Readiness, D-402).
 *
 *   <ExceptionCards asked={askedFor(functions)} onAnswer={answer} now={new Date()} />
 */
export function ExceptionCards({ asked, onAnswer, now }: ExceptionCardsProps) {
  return asked.map((target) => {
    const { check, function: fn } = target;
    const who = check.exception?.askedBy ?? "Somebody";
    return (
      <Card
        key={check.id}
        tone="gold"
        className="gap-3 rounded-xl p-4.5 md:rounded-3xl md:px-7 md:py-6"
        testID={`exception-${check.id}`}
      >
        <Stack gap={1}>
          <Text variant="heading" accessibilityRole="header">
            {`${who} asks for an exception`}
          </Text>
          <Text>{`The ${fn.name} can’t go live without this check unless you allow it.`}</Text>
        </Stack>
        <FactList items={exceptionFacts(target, now)} />
        <Button
          variant="ink"
          className="self-start"
          onPress={() => onAnswer(target)}
          testID={`exception-${check.id}-answer`}
        >
          Answer
        </Button>
      </Card>
    );
  });
}
