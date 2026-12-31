import { useReadiness } from "@ampm/api-client";
import type { FunctionChecks, WeddingProjectStaffView } from "@ampm/core";

import { useReadinessPermissions } from "@/features/wedding-readiness/use-readiness-permissions";

/**
 * What has to be right before each function of a wedding, by the function's id; nothing for whoever does not read the
 * checks, and until they are here.
 *
 *   const checks = useFunctionChecks(wedding);
 *   <FunctionTile fn={sangeet} checks={checks.get(sangeet.id)} … />
 */
export function useFunctionChecks(
  wedding: WeddingProjectStaffView,
): ReadonlyMap<string, FunctionChecks> {
  const { canOpen } = useReadinessPermissions(wedding);
  const readiness = useReadiness(wedding.id, { enabled: canOpen });
  return new Map(readiness.data?.functions.map((each) => [each.function.id, each]));
}
