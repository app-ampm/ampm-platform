import { View } from "react-native";

import { clientAmount } from "@ampm/core";
import { MoneyText, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { decidedChip, decidedLine, decidedWords } from "@/features/approvals/decided.format";
import { useReaderId } from "@/features/approvals/use-reader-id";

import type { FamilyAsk } from "./family-budget.format";

function Answer({ ask: { approval } }: { readonly ask: FamilyAsk }) {
  const readerId = useReaderId();
  const words = decidedWords(approval);
  return (
    <Stack gap={1.5} testID={`budget-answer-${approval.versionNumber}`}>
      <Row gap={3} justify="between" wrap>
        {approval.amount ? (
          <MoneyText amount={clientAmount(approval.amount.minor)} variant="body" weight="bold" />
        ) : null}
        <StatusChip {...decidedChip(approval, readerId)} size="sm" wraps />
      </Row>
      <Text tone="muted" className="text-md">
        {`Version ${approval.versionNumber}. ${decidedLine(approval, readerId, new Date())}`}
      </Text>
      {words ? <Text>{`“${words}”`}</Text> : null}
    </Stack>
  );
}

/**
 * What the family has answered about one line before, the newest first; nothing where they never have.
 *
 *   <BudgetAnswers asks={settled} />
 */
export function BudgetAnswers({ asks }: { readonly asks: readonly FamilyAsk[] }) {
  if (asks.length === 0) return null;
  return (
    <Panel title="What you’ve answered" tone="night" testID="budget-answers">
      <View className="gap-4">
        {asks.map((ask, index) => (
          <View
            key={ask.approval.id}
            className={index > 0 ? "border-t border-subtle pt-4" : undefined}
          >
            <Answer ask={ask} />
          </View>
        ))}
      </View>
    </Panel>
  );
}
