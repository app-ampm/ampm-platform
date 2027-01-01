import { useBudgetLineCosts } from "@ampm/api-client";
import type {
  BudgetLineFinanceView,
  BudgetLineInternalView,
  WeddingProjectStaffView,
} from "@ampm/core";
import { InternalPanel, SectionError, Skeleton } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";

import { costText, percentText } from "./budget.format";
import { useContractFact } from "./line-contract";
import { LineSpent } from "./line-spent";
import type { LineRights } from "./use-budget-permissions";

interface CostFactsProps {
  readonly wedding: WeddingProjectStaffView;
  readonly costs: BudgetLineFinanceView;
}

/** What it costs AMPM, what that leaves, and the contract that pays for it. */
function CostFacts({ wedding, costs }: CostFactsProps) {
  const { cost, margin, marginPercent, contract } = costs;
  const contractFact = useContractFact(wedding, contract);
  const left =
    margin && marginPercent !== null ? `${percentText(marginPercent)}, ${costText(margin)}` : null;
  const items: readonly (FactRow | null)[] = [
    {
      key: "cost",
      label: "Our cost",
      value: cost ? costText(cost) : "Nobody has put one on it yet",
    },
    left ? { key: "margin", label: "Margin", value: left } : null,
    contractFact,
  ];
  return <FactRows items={items.filter((item) => item !== null)} isNarrow />;
}

export interface LineInternalProps {
  readonly wedding: WeddingProjectStaffView;
  readonly line: BudgetLineInternalView;
  readonly rights: LineRights;
}

/**
 * What only some of the team know of a line (ALineTeam): its cost and margin, the contract, and what was spent so far.
 * Whoever may know neither has no panel at all, nor a word that there is one.
 *
 *   <LineInternal wedding={wedding} line={line} rights={rights} />
 */
export function LineInternal({ wedding, line, rights }: LineInternalProps) {
  const { readsCost, readsSpent } = rights;
  const costs = useBudgetLineCosts(wedding.id, line.id, { enabled: readsCost });
  if (!readsCost && !readsSpent) return null;
  return (
    <InternalPanel
      label="Cost and margin. The family never sees this"
      className="gap-4 md:p-6"
      testID="budget-line-internal"
    >
      {costs.isError ? (
        <SectionError title="Our cost" error={costs.error} onRetry={() => void costs.refetch()} />
      ) : null}
      {readsCost && costs.isPending ? <Skeleton className="h-24 w-full" /> : null}
      {costs.data ? <CostFacts wedding={wedding} costs={costs.data} /> : null}
      {readsSpent ? (
        <LineSpent
          projectId={wedding.id}
          lineId={line.id}
          cost={costs.data?.cost}
          rights={rights}
        />
      ) : null}
    </InternalPanel>
  );
}
