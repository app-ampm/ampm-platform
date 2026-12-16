import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leadDemoResponse, type LeadDemoGrantRequest, type LeadDemoResponse } from "@ampm/core";

import { useApiClient } from "../provider";
import { LEADS_QUERY_KEY } from "./use-leads";

/** The query key for a lead's demo; it sits under the lead's, so a lead invalidation refreshes it. */
export function leadDemoQueryKey(leadId: string) {
  return [...LEADS_QUERY_KEY, leadId, "demo"] as const;
}

/**
 * A lead's demo access (`GET /crm/leads/:leadId/demo`, `crm.leads.read`): `{ demo: null }` when the lead
 * never had one (TW-11, D-205).
 *
 *   const { data } = useLeadDemo(lead.id); // data?.demo?.status === "active"
 */
export function useLeadDemo(leadId: string) {
  const api = useApiClient();
  return useQuery<LeadDemoResponse>({
    queryKey: leadDemoQueryKey(leadId),
    queryFn: ({ signal }) => api.get(`/crm/leads/${leadId}/demo`, leadDemoResponse, signal),
    enabled: Boolean(leadId),
  });
}

/** Refreshes the lead (its status moves on a grant), its timeline and its demo after a change. */
function useInvalidateLead() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: LEADS_QUERY_KEY });
}

/**
 * Grants (or grants again) a lead's demo (`POST /crm/leads/:leadId/demo`, `crm.accounts.create`). A
 * `conflict` error means the lead already has a live demo, is closed or converted, or the mobile belongs
 * to another active login; the message says which.
 *
 *   grant.mutate({ phone: "+919876543210" });
 */
export function useGrantLeadDemo(leadId: string) {
  const api = useApiClient();
  const invalidate = useInvalidateLead();
  return useMutation<LeadDemoResponse, Error, LeadDemoGrantRequest>({
    mutationFn: (body) =>
      api.request(`/crm/leads/${leadId}/demo`, { method: "POST", body, schema: leadDemoResponse }),
    onSuccess: invalidate,
  });
}

/**
 * Revokes a lead's demo (`POST /crm/leads/:leadId/demo/revoke`, `crm.accounts.update`): the prospect is
 * signed out and can no longer sign in until the demo is granted again.
 *
 *   revoke.mutate();
 */
export function useRevokeLeadDemo(leadId: string) {
  const api = useApiClient();
  const invalidate = useInvalidateLead();
  return useMutation<LeadDemoResponse, Error, void>({
    mutationFn: () =>
      api.request(`/crm/leads/${leadId}/demo/revoke`, {
        method: "POST",
        body: {},
        schema: leadDemoResponse,
      }),
    onSuccess: invalidate,
  });
}
