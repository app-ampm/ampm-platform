import { useWeddingBudget } from "@ampm/api-client";
import type { Money, WeddingProjectStaffView } from "@ampm/core";
import { budgetReach, canDecideVeryLargeChange } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

import { askedSize, type AskedSize } from "./asked-size";

/**
 * How far asking about these lines goes, against the whole budget; null while none is chosen, for a change that is
 * neither large nor a Super Admin's, and until the budget is here.
 *
 *   const size = useAskedSize(projectId, chosenIds);
 */
export function useAskedSize(projectId: string, lineIds: readonly string[]): AskedSize | null {
  const budget = useWeddingBudget(projectId, { enabled: lineIds.length > 0 }).data;
  const principal = useWeddingPrincipal()({ id: projectId });
  if (!budget || !principal) return null;
  return askedSize(budget, lineIds, canDecideVeryLargeChange(principal));
}

/**
 * The same of putting one line to them at a vendor's price (D-332). Null for someone who reads only some of the
 * lines, who can't be told how far it goes in all: the server weighs it and says so when it is sent.
 *
 *   const size = useAskedPrice(wedding, lineId, proposal.amount);
 */
export function useAskedPrice(
  wedding: Pick<WeddingProjectStaffView, "id" | "projectLead">,
  lineId: string | null,
  amount: Money,
): AskedSize | null {
  const projectId = wedding.id;
  const principal = useWeddingPrincipal()(wedding);
  const readsAll = principal !== null && budgetReach(principal, "read", projectId).all;
  const isWeighed = readsAll && lineId !== null;
  const budget = useWeddingBudget(projectId, { enabled: isWeighed }).data;
  if (!isWeighed || !budget) return null;
  const prices = new Map([[lineId, amount]]);
  return askedSize(budget, [lineId], canDecideVeryLargeChange(principal), prices);
}
