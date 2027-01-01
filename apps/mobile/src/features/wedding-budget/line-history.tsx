import type { ReactNode } from "react";
import { View } from "react-native";

import { useBudgetLineHistory } from "@ampm/api-client";
import {
  formatNearDay,
  type BudgetCorrection,
  type BudgetLineInternalView,
  type StaffApproval,
} from "@ampm/core";
import { Row, Section, SectionError, Skeleton, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { ApprovalAnswers } from "@/features/wedding-approvals/approval-answers";

import {
  askChip,
  askWords,
  correctionWords,
  historyEntries,
  type HistoryEntry,
} from "./budget-line.format";
import { priceText } from "./budget.format";

interface EntryProps {
  readonly number: number;
  /** When it happened: "24 December". */
  readonly day: string;
  readonly trailing?: ReactNode;
  readonly children: ReactNode;
  readonly testID: string;
}

/** One thing that happened: its number, its day, and what it was (ALineTeam's "What's happened"). */
function Entry({ number, day, trailing, children, testID }: EntryProps) {
  return (
    <View
      role="listitem"
      className="flex-row items-start gap-4 border-t border-subtle py-3.5"
      testID={testID}
    >
      <Text
        variant="stat"
        tone="accent"
        accessibilityRole="text"
        className="min-w-5 shrink-0 text-3xl"
      >
        {number}
      </Text>
      <View className="min-w-0 flex-1 gap-1">
        <Row gap={3} justify="between" wrap>
          <Text weight="semibold" tone="primary" className="text-md">
            {day}
          </Text>
          {trailing}
        </Row>
        {children}
      </View>
    </View>
  );
}

const Quiet = ({ children }: { readonly children: string }) => (
  <Text tone="muted" className="text-sm">
    {children}
  </Text>
);

/** One time the family was asked: the amount as it was then, what became of it, and what each of them said. */
function Ask({ approval, number }: { readonly approval: StaffApproval; readonly number: number }) {
  const now = new Date();
  const { amount, requestedAt, versionNumber } = approval;
  return (
    <Entry
      number={number}
      day={formatNearDay(requestedAt, now)}
      trailing={<StatusMark {...askChip(approval, now)} />}
      testID={`budget-ask-${versionNumber}`}
    >
      {amount ? (
        <Text className="text-md">{`The family was asked about ${priceText(amount)}`}</Text>
      ) : null}
      <Quiet>{askWords(approval)}</Quiet>
      <ApprovalAnswers approval={approval} />
    </Entry>
  );
}

function Correction({
  correction,
  number,
}: {
  readonly correction: BudgetCorrection;
  readonly number: number;
}) {
  const { id, from, to, reason, at } = correction;
  return (
    <Entry number={number} day={formatNearDay(at, new Date())} testID={`budget-correction-${id}`}>
      <Text className="text-md">{`Corrected from ${priceText(from)} to ${priceText(to)}`}</Text>
      <Text className="text-md">{`“${reason}”`}</Text>
      <Quiet>{correctionWords(correction)}</Quiet>
    </Entry>
  );
}

const keyOf = (entry: HistoryEntry): string =>
  entry.kind === "ask" ? entry.approval.id : entry.correction.id;

interface AcceptedProps {
  readonly proposal: NonNullable<BudgetLineInternalView["proposal"]>;
  readonly number: number;
}

/** Where a line made from a hotel's proposal began. */
function Accepted({ proposal: { versionNumber, amount, acceptedAt }, number }: AcceptedProps) {
  const version = `Version ${versionNumber}`;
  return (
    <Entry
      number={number}
      day={acceptedAt ? formatNearDay(acceptedAt, new Date()) : version}
      testID="budget-accepted"
    >
      <Text className="text-md">{`${priceText(amount)}, accepted with the hotel’s proposal`}</Text>
      {acceptedAt ? <Quiet>{version}</Quiet> : null}
    </Entry>
  );
}

export interface LineHistoryProps {
  readonly projectId: string;
  readonly line: BudgetLineInternalView;
}

/** What has passed between AMPM and the family about a line (TW-37), the newest first. */
export function LineHistory({ projectId, line }: LineHistoryProps) {
  const history = useBudgetLineHistory(projectId, line.id);
  const title = "What’s happened";
  if (history.isError) {
    return (
      <SectionError title={title} error={history.error} onRetry={() => void history.refetch()} />
    );
  }
  const entries = history.data ? historyEntries(history.data) : [];
  const isNothing = history.isSuccess && entries.length === 0 && !line.proposal;
  return (
    <Section title={title} testID="budget-line-history">
      {history.isPending ? <Skeleton className="h-20 w-full" /> : null}
      {isNothing ? (
        <Text tone="muted">Nothing yet. Each time the family is asked about it is kept here.</Text>
      ) : null}
      {history.isSuccess && !isNothing ? (
        <View role="list" className="border-b border-subtle">
          {entries.map((entry, index) =>
            entry.kind === "ask" ? (
              <Ask key={keyOf(entry)} approval={entry.approval} number={index + 1} />
            ) : (
              <Correction key={keyOf(entry)} correction={entry.correction} number={index + 1} />
            ),
          )}
          {line.proposal ? <Accepted proposal={line.proposal} number={entries.length + 1} /> : null}
        </View>
      ) : null}
    </Section>
  );
}
