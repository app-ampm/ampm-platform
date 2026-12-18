import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  leadBulkAssignResponse,
  leadQuestionnaireTemplate,
  leadSourceList,
  leadView,
  type LeadBulkAssignRequest,
  type LeadBulkAssignResponse,
  type LeadCreateRequest,
  type LeadQuestionnaireTemplate,
  type LeadSourceList,
  type LeadView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { LEADS_QUERY_KEY } from "./use-leads";

/*
 * The Sales workspace's board tools (TW-10/TW-11, D-234): a manual New lead, bulk assign, the active
 * lead sources and the questionnaire template. The two writes invalidate the LEADS prefix, so the
 * board, the list and any open lead refresh together.
 */

export const LEAD_SOURCES_QUERY_KEY = ["crm", "lead-sources"] as const;
export const LEAD_QUESTIONNAIRE_QUERY_KEY = ["crm", "lead-questionnaire"] as const;

/** Create a lead by hand, for a call or an Instagram message (`POST /crm/leads`, `crm.leads.create`). */
export function useCreateLead() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<LeadView, Error, LeadCreateRequest>({
    mutationFn: (body) => api.request("/crm/leads", { method: "POST", body, schema: leadView }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: LEADS_QUERY_KEY });
    },
  });
}

/**
 * Give many leads one owner, or none (`POST /crm/leads/bulk-assign`, `crm.leads.update`). All or
 * nothing: a lead that cannot take the change refuses the batch.
 *
 * @example
 * const bulk = useBulkAssignLeads();
 * bulk.mutate({ leadIds: picked, ownerUserId: me.id });
 */
export function useBulkAssignLeads() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<LeadBulkAssignResponse, Error, LeadBulkAssignRequest>({
    mutationFn: (body) =>
      api.request("/crm/leads/bulk-assign", {
        method: "POST",
        body,
        schema: leadBulkAssignResponse,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: LEADS_QUERY_KEY });
    },
  });
}

/** The active lead sources (`GET /crm/lead-sources`, `crm.leads.read`): the form's and the filter's choices. */
export function useLeadSources() {
  const api = useApiClient();
  return useQuery<LeadSourceList>({
    queryKey: LEAD_SOURCES_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/crm/lead-sources", leadSourceList, signal),
    staleTime: 5 * 60_000,
  });
}

/** The questionnaire's questions (`GET /crm/lead-questionnaire`, `crm.leads.read`), set in configuration. */
export function useLeadQuestionnaire() {
  const api = useApiClient();
  return useQuery<LeadQuestionnaireTemplate>({
    queryKey: LEAD_QUESTIONNAIRE_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/crm/lead-questionnaire", leadQuestionnaireTemplate, signal),
    staleTime: 5 * 60_000,
  });
}
