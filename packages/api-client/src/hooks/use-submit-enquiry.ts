import { useMutation } from "@tanstack/react-query";
import {
  accessHelpResponse,
  leadEnquiryResponse,
  type AccessHelpRequest,
  type AccessHelpResponse,
  type LeadEnquiryRequest,
  type LeadEnquiryResponse,
} from "@ampm/core";

import { useApiClient } from "../provider";

/**
 * Submits the public enquiry form (PUB-06). No authentication — the API captures consent, flags a
 * duplicate contact for Sales and notifies them; the response carries only the first name (AC-01.1).
 */
export function useSubmitEnquiry() {
  const api = useApiClient();
  return useMutation<LeadEnquiryResponse, Error, LeadEnquiryRequest>({
    mutationFn: (body) =>
      api.request("/crm/enquiries", { method: "POST", body, schema: leadEnquiryResponse }),
  });
}

/**
 * Sends AUTH-04's access-help request (D-230): no authentication; the API files it for Sales and answers
 * `{ received: true }` whoever asks, so the form says nothing about whether an account exists.
 *
 * @example
 * useRequestAccessHelp().mutate({ name, email, message, botToken });
 */
export function useRequestAccessHelp() {
  const api = useApiClient();
  return useMutation<AccessHelpResponse, Error, AccessHelpRequest>({
    mutationFn: (body) =>
      api.request("/crm/access-help", { method: "POST", body, schema: accessHelpResponse }),
  });
}
