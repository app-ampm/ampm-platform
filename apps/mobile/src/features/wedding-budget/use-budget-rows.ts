import { useWeddingBudget, useWeddingBudgetCosts } from "@ampm/api-client";
import type { WeddingBudget, WeddingProjectStaffView } from "@ampm/core";

import type { BudgetRow } from "./budget-groups";
import { useBudgetPermissions } from "./use-budget-permissions";

export interface BudgetRows {
  /** Null until it is all here. */
  readonly budget: WeddingBudget | null;
  /** Its lines, each with what it costs AMPM for someone who may know. */
  readonly rows: readonly BudgetRow[];
  /** Whether they may know what all of it costs, and so what that adds up to (AC-07.2). */
  readonly readsAllCosts: boolean;
  readonly error: Error | null;
  readonly refetch: () => void;
}

const NONE: readonly BudgetRow[] = [];

/**
 * A wedding's budget as its reader may have it. AMPM's costs come in an answer of their own, asked for only by
 * someone who may know them, and are laid beside the lines here: they may be of fewer lines than are read.
 *
 *   const { budget, rows, readsAllCosts, error } = useBudgetRows(wedding);
 */
export function useBudgetRows(wedding: WeddingProjectStaffView): BudgetRows {
  const { canOpen, readsCosts } = useBudgetPermissions(wedding);
  const lines = useWeddingBudget(wedding.id, { enabled: canOpen });
  const costs = useWeddingBudgetCosts(wedding.id, { enabled: canOpen && readsCosts });
  const refetch = (): void => {
    void lines.refetch();
    if (readsCosts) void costs.refetch();
  };
  const isHere = lines.data !== undefined && (!readsCosts || costs.data !== undefined);
  const costOf = new Map(costs.data?.lines.map((line) => [line.id, line]));
  return {
    budget: isHere ? lines.data : null,
    rows: isHere
      ? lines.data.lines.map((line) => ({ line, costs: costOf.get(line.id) ?? null }))
      : NONE,
    readsAllCosts: costs.data?.costs != null,
    error: isHere ? null : (lines.error ?? costs.error),
    refetch,
  };
}
