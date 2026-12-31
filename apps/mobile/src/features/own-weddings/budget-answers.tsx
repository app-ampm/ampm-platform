import { View } from "react-native";

import { clientAmount } from "@ampm/core";
import { MoneyText, Row, Section, StatusChip, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { decidedChip, decidedLine, decidedWords } from "@/features/approvals/decided.format";
import { useReaderId } from "@/features/approvals/use-reader-id";

import type { FamilyAsk } from "./family-budget.format";

function Answer({ ask: { approval } }: { readonly ask: FamilyAsk }) {
  const readerId = useReaderId();
  const words = decidedWords(approval);
  return (
    <View
      className="gap-1 border-t border-subtle py-3.5"
      testID={`budget-answer-${approval.versionNumber}`}
    >
      <Row gap={3} justify="between" align="center" wrap>
        {approval.amount ? (
          <MoneyText
            amount={clientAmount(approval.amount.minor)}
            variant="body"
            weight="semibold"
            tone="primary"
            className="text-md"
          />
        ) : null}
        <StatusChip {...decidedChip(approval, readerId)} size="sm" wraps />
      </Row>
      <Text className="text-sm">
        {`Version ${approval.versionNumber}. ${decidedLine(approval, readerId, new Date())}`}
      </Text>
      {words ? <Text className="text-md">{`“${words}”`}</Text> : null}
    </View>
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
    <Section title="What you’ve answered" testID="budget-answers">
      <RowList>
        {asks.map((ask) => (
          <Answer key={ask.approval.id} ask={ask} />
        ))}
      </RowList>
    </Section>
  );
}
