import { useMutation } from "@tanstack/react-query";
import {
  portalVerifyPaymentResponse,
  type PortalVerifyPaymentRequest,
  type PortalVerifyPaymentResponse,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useRefreshPortalPlan } from "./use-portal-plan";

/**
 * Confirm a Razorpay hosted-checkout payment (`POST /crm/portal/verify-payment`). The signed-in client
 * posts back the checkout result (payment id, order id, signature) for their OWN pending subscription;
 * the server verifies the signature and runs the same activation the webhook runs. Either way
 * it reads `/me` and the plan again: the new entitlement (hotel discovery) shows at once, also when the
 * reply was lost on the way but the payment went through.
 */
export function useVerifyPayment() {
  const api = useApiClient();
  const refresh = useRefreshPortalPlan();
  return useMutation<PortalVerifyPaymentResponse, Error, PortalVerifyPaymentRequest>({
    mutationFn: (body) =>
      api.request("/crm/portal/verify-payment", {
        method: "POST",
        body,
        schema: portalVerifyPaymentResponse,
      }),
    onSettled: refresh,
  });
}
