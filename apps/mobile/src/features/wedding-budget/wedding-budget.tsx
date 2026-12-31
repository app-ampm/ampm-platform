import { useState } from "react";

import { useMe } from "@ampm/api-client";
import {
  askedLine,
  sumBudget,
  type PaymentMilestone,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { Columns, EmptyState, SectionError, Skeleton, Stack } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { ChangesPanel } from "@/features/wedding-changes/changes-panel";
import { MilestoneLine } from "@/features/wedding-payments/milestone-line";
import { WeddingHead } from "@/features/weddings/wedding-head";

import { BudgetActions } from "./budget-actions";
import { BudgetFigures, useClientMoney } from "./budget-figures";
import { rowsInView, sumRows, type BudgetRow } from "./budget-groups";
import { BudgetLineSheet } from "./budget-line-sheet";
import { BudgetLines, type BudgetLinesProps } from "./budget-lines";
import { BudgetPlanPanel } from "./budget-plan-panel";
import { linesCount } from "./budget.format";
import { OpenProposals, useOpenProposals } from "./open-proposals";
import { useBudgetPermissions } from "./use-budget-permissions";
import { useBudgetRows } from "./use-budget-rows";

interface WeddingOf {
  readonly wedding: WeddingProjectStaffView;
}

function BudgetLoading() {
  return (
    <Stack gap={3} testID="budget-loading">
      <Skeleton className="h-36 w-full" />
      <Skeleton className="h-96 w-full" />
    </Stack>
  );
}

/** What the lines with the family come to; null while none is. */
function waitingOf(rows: readonly BudgetRow[]) {
  const waiting = rowsInView(rows, "waiting");
  if (waiting.length === 0) return null;
  return {
    // At what each is put to them, which for a vendor's price is not what was planned (D-332).
    amount: sumBudget(waiting.map(({ line }) => askedLine(line))).planned,
    note: `${linesCount(waiting.length)} to say yes to`,
  };
}

function NoLines({ canAdd, onAdd }: { readonly canAdd: boolean; readonly onAdd: () => void }) {
  return (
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
  );
}

interface PlanAndMilestonesProps extends Pick<BudgetLinesProps, "wedding" | "budget"> {
  readonly milestones: readonly PaymentMilestone[];
}

/** The budget as a plan, and at a desk under the fourth of its figures the days the client pays on. */
function PlanAndMilestones({ wedding, budget, milestones }: PlanAndMilestonesProps) {
  const plan = <BudgetPlanPanel budget={budget} />;
  if (milestones.length === 0) return plan;
  return (
    <Columns ratios={[3, 1]} at="xl" gap={3} stackedGap={3}>
      {plan}
      <Panel title="Client milestones" className="grow gap-5 xl:px-6">
        <MilestoneLine wedding={wedding} milestones={milestones} />
      </Panel>
    </Columns>
  );
}

/** Its figures, its plan beside the days the client pays on, what others changed, and every line. */
function Workbook({ wedding, budget, rows, readsAllCosts }: BudgetLinesProps) {
  const money = useClientMoney(wedding);
  const milestones = money?.milestones ?? [];
  return (
    <Stack gap={9} className="lg:gap-12" testID="wedding-budget">
      <Stack gap={3}>
        <BudgetFigures
          total={sumRows(rows, readsAllCosts)}
          waiting={waitingOf(rows)}
          money={money}
        />
        <ChangesPanel wedding={wedding} isOfMoney />
        <PlanAndMilestones wedding={wedding} budget={budget} milestones={milestones} />
      </Stack>
      <BudgetLines {...{ wedding, budget, rows, readsAllCosts }} />
    </Stack>
  );
}

function OpenBudget({ wedding }: WeddingOf) {
  const { budget, rows, readsAllCosts, error, refetch } = useBudgetRows(wedding);
  const { canAdd } = useBudgetPermissions(wedding);
  const proposals = useOpenProposals(wedding);
  const [isAdding, setIsAdding] = useState(false);
  const add = (): void => setIsAdding(true);
  const isLoaded = budget !== null && error === null;
  const actions =
    isLoaded && rows.length > 0 ? (
      <BudgetActions wedding={wedding} rows={rows} isMain={proposals.length === 0} onAdd={add} />
    ) : undefined;
  return (
    <>
      <WeddingHead wedding={wedding} section="budget" actions={actions} />
      {error ? <SectionError title="Budget" error={error} onRetry={refetch} /> : null}
      {budget === null && error === null ? <BudgetLoading /> : null}
      {isLoaded ? (
        <Stack gap={4.5}>
          <OpenProposals wedding={wedding} proposals={proposals} />
          {rows.length === 0 ? (
            <NoLines canAdd={canAdd} onAdd={add} />
          ) : (
            <Workbook {...{ wedding, budget, rows, readsAllCosts }} />
          )}
        </Stack>
      ) : null}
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
 * A wedding's budget (TW-36, AFinance, D-323): what has come in, what is approved and what waits for the family, the
 * budget as a floor plan beside the days the client pays on, and every line by category or by function, with what AMPM
 * pays beside it for those who may know. With the changes others have still to look at (D-327), adding lines, showing
 * them to the family and asking for its yes. The hotel and vendor teams see the lines bought from the side they look after.
 *
 *   <WeddingBudget wedding={wedding} />
 */
export function WeddingBudget({ wedding }: WeddingOf) {
  const { canOpen } = useBudgetPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (canOpen) return <OpenBudget wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="budget" />
      {isKnown ? (
        <EmptyState icon="lock" title="Budgets aren’t part of your role" />
      ) : (
        <BudgetLoading />
      )}
    </>
  );
}
