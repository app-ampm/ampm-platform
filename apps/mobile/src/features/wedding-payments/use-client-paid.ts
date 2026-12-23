import { useWeddingPayments } from "@ampm/api-client";
import type { WeddingPayments, WeddingProjectStaffView } from "@ampm/core";

import { usePaymentPermissions } from "./use-payment-permissions";

/**
 * What a wedding's client has been asked for and has paid; undefined until it is here, and for someone who does
 * not read it, for whom nothing is asked of the server.
 *
 *   const paid = useClientPaid(wedding)?.received;
 */
export function useClientPaid(
  wedding: WeddingProjectStaffView,
): WeddingPayments["totals"] | undefined {
  const { canRead } = usePaymentPermissions(wedding).client;
  return useWeddingPayments(wedding.id, { enabled: canRead }).data?.totals;
}
