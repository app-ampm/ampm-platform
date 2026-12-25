import { leadPage, type LeadListQuery, type LeadView } from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";

export const LEADS_QUERY_KEY = ["crm", "leads"] as const;

function leadsPath(query: Partial<LeadListQuery>): string {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.ownerUserId) params.set("ownerUserId", query.ownerUserId);
  if (query.unassigned) params.set("unassigned", query.unassigned);
  if (query.source) params.set("source", query.source);
  if (query.destinationId) params.set("destinationId", query.destinationId);
  if (query.weddingFrom) params.set("weddingFrom", query.weddingFrom);
  if (query.weddingTo) params.set("weddingTo", query.weddingTo);
  if (query.q) params.set("q", query.q);
  if (query.cursor) params.set("cursor", query.cursor);
  params.set("limit", String(query.limit ?? 50));
  return `/crm/leads?${params.toString()}`;
}

/** The Sales lead pipeline (`GET /crm/leads`, `crm.leads.read`), cursor-paginated by lead id. */
export function useLeads(query: Partial<LeadListQuery> = {}, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<LeadView>(
    [...LEADS_QUERY_KEY, query],
    (cursor, signal) => api.get(leadsPath({ ...query, cursor }), leadPage, signal),
    options,
  );
}
