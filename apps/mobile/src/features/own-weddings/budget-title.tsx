import { useClientBudget, useClientPayments } from "@ampm/api-client";
import type { ClientWeddingView } from "@ampm/core";
import { ScreenHeader } from "@ampm/ui";

import { budgetHeadline } from "./family-money";

/**
 * Over the family's budget (ABudget): what the wedding comes to, and how much of it is paid.
 *
 *   <BudgetTitle wedding={wedding} />
 */
export function BudgetTitle({ wedding: { id } }: { readonly wedding: ClientWeddingView }) {
  const budget = useClientBudget(id).data;
  const payments = useClientPayments(id).data;
  if (!budget || !payments) return <ScreenHeader size="display" title="Budget" />;
  const { title, line } = budgetHeadline(budget, payments);
  return <ScreenHeader size="display" title={title} subtitle={line ?? undefined} />;
}
