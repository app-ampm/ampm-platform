import { useState } from "react";

import { useBudgetProposals, useMe } from "@ampm/api-client";
import {
  askedLine,
  capitalised,
  countWord,
  sumBudget,
  type BudgetProposal,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { Button, EmptyState, SectionError, Skeleton, Stack, Text, useLayoutAt } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";
import { TableCard } from "@/features/hotels-admin/table-card";
import { ChangesPanel } from "@/features/wedding-changes/changes-panel";
import { useClientPaid } from "@/features/wedding-payments/use-client-paid";

import { BudgetActions } from "./budget-actions";
import { BudgetCards } from "./budget-cards";
import {
  groupRows,
  rowsInView,
  sumRows,
  type BudgetBy,
  type BudgetRow,
  type BudgetView,
} from "./budget-groups";
import { BudgetHeader, BudgetLooks } from "./budget-header";
import { BudgetLineSheet } from "./budget-line-sheet";
import { BudgetRowsList } from "./budget-rows";
import { BudgetTable, type BudgetListProps } from "./budget-table";
import { linesCount } from "./budget.format";
import { FromProposalSheet } from "./from-proposal-sheet";
import { useBudgetPermissions } from "./use-budget-permissions";
import { useBudgetRows, type BudgetRows } from "./use-budget-rows";
import { useFolded } from "./use-folded";

interface WeddingOf {
  readonly wedding: WeddingProjectStaffView;
}

type LoadedBudget = BudgetRows & { readonly budget: NonNullable<BudgetRows["budget"]> };

function BudgetLoading() {
  return (
    <Stack gap={4.5} testID="budget-loading">
      <Skeleton className="h-28 w-full rounded-3xl" />
      <Skeleton className="h-72 w-full rounded-3xl" />
    </Stack>
  );
}

/** What the band says of the accepted proposals the budget lacks. */
function openProposalWords(proposals: readonly BudgetProposal[]) {
  const [first] = proposals;
  if (proposals.length === 1 && first) {
    return {
      title: `${first.hotel.name} is accepted, and isn’t in the budget yet`,
      body: "Its price is agreed, so the line comes in approved.",
      action: "Put it on the budget",
    };
  }
  return {
    title: `${capitalised(countWord(proposals.length))} accepted proposals aren’t in the budget yet`,
    body: "Their prices are agreed, so each line comes in approved.",
    action: "Put them on the budget",
  };
}

/** The hotels' proposals the family has accepted that the budget lacks, and the way to put them on it. */
function OpenProposals({ wedding }: WeddingOf) {
  const { canAdd } = useBudgetPermissions(wedding);
  const proposals = useBudgetProposals(wedding.id, { enabled: canAdd }).data?.items ?? [];
  const [isOpen, setIsOpen] = useState(false);
  if (!canAdd) return null;
  const words = openProposalWords(proposals);
  return (
    <>
      {proposals.length > 0 ? (
        <ActionBanner
          icon="file"
          title={words.title}
          action={
            <Button variant="ink" onPress={() => setIsOpen(true)} testID="budget-from-proposal">
              {words.action}
            </Button>
          }
          testID="budget-open-proposals"
        >
          {words.body}
        </ActionBanner>
      ) : null}
      <FromProposalSheet
        projectId={wedding.id}
        proposals={proposals}
        open={isOpen}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}

const NONE: Readonly<Record<Exclude<BudgetView, "all">, { title: string; description: string }>> = {
  to_ask: {
    title: "Nothing left to ask about",
    description: "Every line is approved or with the family.",
  },
  waiting: {
    title: "Nothing waits for them",
    description: "Ask the family about a line, and it waits here for their yes.",
  },
  approved: {
    title: "Nothing approved yet",
    description: "What the family says yes to is locked, and stands here.",
  },
};

/** The table, with as many of its columns as there is room for, and what its sums are of. */
function LinesTable({ list, addsUpCosts }: { list: BudgetListProps; addsUpCosts: boolean }) {
  const showsMargin = useLayoutAt("lg");
  const showsSpent = useLayoutAt("xl");
  return (
    <TableCard testID="budget-card">
      <BudgetTable {...list} showsMargin={showsMargin} showsSpent={showsSpent} />
      {addsUpCosts ? (
        <Text tone="muted" className="px-3.5 pt-3 text-md">
          What’s in bold adds up our cost{showsMargin ? " and margin" : ""} for approved lines only
          {showsSpent ? ", and what’s spent on every line." : "."}
        </Text>
      ) : null}
    </TableCard>
  );
}

/** The lines a chip asks for, under their headings. */
function Lines({ wedding, budget, rows, readsAllCosts }: WeddingOf & LoadedBudget) {
  const isTable = useLayoutAt("md");
  const { readsCosts } = useBudgetPermissions(wedding);
  const [view, setView] = useState<BudgetView>("all");
  const [by, setBy] = useState<BudgetBy>("category");
  const folded = useFolded(rows.length);
  const shown = rowsInView(rows, view);
  const list = {
    projectId: wedding.id,
    groups: groupRows(budget, shown, by, readsAllCosts),
    by,
    total: sumRows(shown, readsAllCosts),
    readsCosts,
    ...folded,
  };
  const table = isTable ? (
    <LinesTable list={list} addsUpCosts={readsAllCosts} />
  ) : (
    <BudgetRowsList {...list} />
  );
  return (
    <Stack gap={4.5}>
      <BudgetLooks rows={rows} view={view} onView={setView} by={by} onSort={setBy} />
      {shown.length === 0 && view !== "all" ? (
        <EmptyState {...NONE[view]} icon="check-circle" testID="budget-none-in-view" />
      ) : (
        table
      )}
    </Stack>
  );
}

/** What the lines with the family come to; null while none is. */
function waitingCard(rows: readonly BudgetRow[]) {
  const waiting = rowsInView(rows, "waiting");
  if (waiting.length === 0) return null;
  return {
    // At what each is put to them, which for a vendor's price is not what was planned (D-332).
    amount: sumBudget(waiting.map(({ line }) => askedLine(line))).planned,
    note: `${linesCount(waiting.length)} to say yes to`,
  };
}

function Workbook({ wedding, onAdd, ...loaded }: WeddingOf & LoadedBudget & { onAdd: () => void }) {
  const { canAdd } = useBudgetPermissions(wedding);
  const paid = useClientPaid(wedding)?.received;
  const { rows, readsAllCosts } = loaded;
  if (rows.length === 0) {
    return (
      <Stack gap={4.5}>
        <OpenProposals wedding={wedding} />
        <EmptyState
          icon="wallet"
          title="No budget yet"
          description={
            canAdd
              ? "Add what this wedding will pay for, line by line. The family sees a line once you show it to them."
              : "What this wedding pays for will be here once it is planned."
          }
          action={canAdd ? { label: "Add a line", onPress: onAdd, variant: "primary" } : undefined}
          testID="budget-none"
        />
      </Stack>
    );
  }
  return (
    <Stack gap={4.5} testID="wedding-budget">
      <BudgetHeader actions={<BudgetActions wedding={wedding} rows={rows} onAdd={onAdd} />} />
      <OpenProposals wedding={wedding} />
      <BudgetCards
        total={sumRows(rows, readsAllCosts)}
        waiting={waitingCard(rows)}
        paid={paid && paid.minor > 0 ? paid : null}
      />
      <ChangesPanel wedding={wedding} isOfMoney />
      <Lines wedding={wedding} {...loaded} />
    </Stack>
  );
}

function OpenBudget({ wedding }: WeddingOf) {
  const { budget, error, refetch, ...rest } = useBudgetRows(wedding);
  const { canAdd } = useBudgetPermissions(wedding);
  const [isAdding, setIsAdding] = useState(false);
  if (error) return <SectionError title="Budget" error={error} onRetry={refetch} />;
  if (!budget) return <BudgetLoading />;
  return (
    <>
      <Workbook
        wedding={wedding}
        budget={budget}
        error={error}
        refetch={refetch}
        onAdd={() => setIsAdding(true)}
        {...rest}
      />
      {canAdd ? (
        <BudgetLineSheet
          wedding={wedding}
          line={null}
          open={isAdding}
          onClose={() => setIsAdding(false)}
        />
      ) : null}
    </>
  );
}

/**
 * A wedding's budget (TW-36, Admin-Budget, D-323): what is planned and approved by category or by function,
 * with what AMPM pays beside it for those who may know, the changes others have still to look at (D-327), adding
 * lines, showing them to the family and asking for its yes. The hotel and vendor teams see the lines bought from the side they look after.
 *
 *   <WeddingBudget wedding={wedding} />
 */
export function WeddingBudget({ wedding }: WeddingOf) {
  const { canOpen } = useBudgetPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <BudgetLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="Budgets aren’t part of your role" />;
  return <OpenBudget wedding={wedding} />;
}
