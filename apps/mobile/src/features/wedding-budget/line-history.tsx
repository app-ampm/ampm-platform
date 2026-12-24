import { useBudgetLineHistory } from "@ampm/api-client";
import {
  clientAmount,
  formatShortDay,
  type BudgetCorrection,
  type BudgetLineInternalView,
  type StaffApproval,
} from "@ampm/core";
import { MoneyText, Row, SectionError, Skeleton, Stack, StatusChip, Text } from "@ampm/ui";
import { View } from "react-native";

import { Panel } from "@/components/panel";
import { ApprovalAnswers } from "@/features/wedding-approvals/approval-answers";

import {
  askChip,
  askWords,
  correctionWords,
  historyEntries,
  type HistoryEntry,
} from "./budget-line.format";
import { priceText } from "./budget.format";

/** One time the family was asked: the amount as it was then, what became of it, and what each of them said. */
function Ask({ approval }: { readonly approval: StaffApproval }) {
  const now = new Date();
  return (
    <Stack gap={1.5} testID={`budget-ask-${approval.versionNumber}`}>
      <Row gap={3} justify="between" wrap>
        {approval.amount ? (
          <MoneyText
            amount={clientAmount(approval.amount.minor)}
            variant="body"
            weight="extrabold"
          />
        ) : null}
        <StatusChip {...askChip(approval, now)} size="sm" wraps />
      </Row>
      <Text tone="muted" className="text-md">
        {askWords(approval, now)}
      </Text>
      <ApprovalAnswers approval={approval} />
    </Stack>
  );
}

function Correction({ correction }: { readonly correction: BudgetCorrection }) {
  const { id, from, to, reason } = correction;
  return (
    <Stack gap={1.5} testID={`budget-correction-${id}`}>
      <Text weight="extrabold">{`Corrected from ${priceText(from)} to ${priceText(to)}`}</Text>
      <Text>{`“${reason}”`}</Text>
      <Text tone="muted" className="text-md">
        {correctionWords(correction, new Date())}
      </Text>
    </Stack>
  );
}

const keyOf = (entry: HistoryEntry): string =>
  entry.kind === "ask" ? entry.approval.id : entry.correction.id;

/** Where a line made from a hotel's proposal began. */
function Accepted({ proposal }: Pick<BudgetLineInternalView, "proposal">) {
  if (!proposal) return null;
  const { versionNumber, amount, acceptedAt } = proposal;
  const when = acceptedAt ? `, ${formatShortDay(acceptedAt, new Date())}` : "";
  return (
    <Stack gap={1.5} testID="budget-accepted">
      <Text weight="extrabold">{`${priceText(amount)}, accepted with the hotel’s proposal`}</Text>
      <Text tone="muted" className="text-md">{`Version ${versionNumber}${when}`}</Text>
    </Stack>
  );
}

export interface LineHistoryProps {
  readonly projectId: string;
  readonly line: BudgetLineInternalView;
}

/** What has passed between AMPM and the family about a line (TW-37), the newest first. */
export function LineHistory({ projectId, line }: LineHistoryProps) {
  const history = useBudgetLineHistory(projectId, line.id);
  const title = "History";
  if (history.isError) {
    return (
      <SectionError title={title} error={history.error} onRetry={() => void history.refetch()} />
    );
  }
  const entries = history.data ? historyEntries(history.data) : [];
  const isNothing = history.isSuccess && entries.length === 0 && !line.proposal;
  const RULED = "border-t border-subtle pt-4";
  return (
    <Panel title={title} testID="budget-line-history">
      {history.isPending ? <Skeleton className="h-20 w-full" /> : null}
      {isNothing ? (
        <Text tone="muted">Nothing yet. Each time the family is asked about it is kept here.</Text>
      ) : null}
      <View className="gap-4">
        {entries.map((entry, index) => (
          <View key={keyOf(entry)} className={index > 0 ? RULED : undefined}>
            {entry.kind === "ask" ? (
              <Ask approval={entry.approval} />
            ) : (
              <Correction correction={entry.correction} />
            )}
          </View>
        ))}
        {line.proposal && history.isSuccess ? (
          <View className={entries.length > 0 ? RULED : undefined}>
            <Accepted proposal={line.proposal} />
          </View>
        ) : null}
      </View>
    </Panel>
  );
}
