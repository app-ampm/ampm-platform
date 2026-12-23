import { useWeddingBudget } from "@ampm/api-client";
import { canDecideVeryLargeChange } from "@ampm/policy";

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
