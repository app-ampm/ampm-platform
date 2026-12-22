import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  portalBankTransferResponse,
  type PortalBankTransferRequest,
  type PortalBankTransferResponse,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { ME_QUERY_KEY } from "./use-me";

/**
 * A signed-in client buys a plan for their own account and will pay by bank transfer
 * (`POST /crm/portal/bank-transfer`, 201, D-305): the subscription waits for Finance to record the
 * transfer, with no order to pay online. `usePortalSubscribe` starts the online payment instead.
 */
export function usePortalBankTransfer() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<PortalBankTransferResponse, Error, PortalBankTransferRequest>({
    mutationFn: (body) =>
      api.request("/crm/portal/bank-transfer", {
        method: "POST",
        body,
        schema: portalBankTransferResponse,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
  });
}
