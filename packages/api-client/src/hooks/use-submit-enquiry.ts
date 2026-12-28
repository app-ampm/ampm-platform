import { useMutation } from "@tanstack/react-query";
import {
  accessHelpResponse,
  demoCodeSent,
  demoOpened,
  leadEnquiryResponse,
  type AccessHelpRequest,
  type AccessHelpResponse,
  type DemoCodeRequest,
  type DemoCodeSent,
  type DemoOpened,
  type DemoRequestInput,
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
 * Asks for the demo on the website (PUB-06, D-442): the API saves the request and sends a code to the mobile and the email
 * they gave. `replaces` names their own request of a moment ago, when they come back to correct it.
 *
 * @example
 * useRequestDemo().mutate({ ...request, replaces: sent?.requestId }, { onSuccess: setSent });
 */
export function useRequestDemo() {
  const api = useApiClient();
  return useMutation<DemoCodeSent, Error, DemoRequestInput>({
    mutationFn: (body) =>
      api.request("/crm/demo-requests", {
        method: "POST",
        body,
        schema: demoCodeSent,
        anonymous: true,
      }),
  });
}

/**
 * Sends another code for the same request; the last one stops working.
 *
 * @example
 * useSendDemoCodeAgain().mutate(sent.requestId, { onSuccess: setSent });
 */
export function useSendDemoCodeAgain() {
  const api = useApiClient();
  return useMutation<DemoCodeSent, Error, string>({
    mutationFn: (requestId) =>
      api.request(`/crm/demo-requests/${requestId}/code`, {
        method: "POST",
        schema: demoCodeSent,
        anonymous: true,
      }),
  });
}

/**
 * Types the code back, which opens the demo: the answer says what it led to, and with `open` carries the entry that signs
 * them in to it on the portal.
 *
 * @example
 * useOpenDemo().mutate({ requestId: sent.requestId, code });
 */
export function useOpenDemo() {
  const api = useApiClient();
  return useMutation<DemoOpened, Error, DemoCodeRequest & { readonly requestId: string }>({
    mutationFn: ({ requestId, code }) =>
      api.request(`/crm/demo-requests/${requestId}/verify`, {
        method: "POST",
        body: { code },
        schema: demoOpened,
        anonymous: true,
      }),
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
