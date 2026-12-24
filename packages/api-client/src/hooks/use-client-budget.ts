import { useMutation, useQuery } from "@tanstack/react-query";
import {
  clientBudget,
  clientBudgetLine,
  documentLinkView,
  type ClientBudget,
  type ClientBudgetLine,
  type DocumentLinkView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CLIENT_WEDDINGS_QUERY_KEY } from "./use-client-weddings";

/** Everything a family reads of one wedding's budget hangs under this, and this under their weddings. */
const clientBudgetKey = (projectId: string) =>
  [...CLIENT_WEDDINGS_QUERY_KEY, projectId, "budget"] as const;

/**
 * The family's own budget (CP-24): the lines AMPM shares with them, what is planned and what they approved. It
 * hangs under their weddings, so reading those again reads this too.
 *
 *   const budget = useClientBudget(wedding.id);
 */
export function useClientBudget(projectId: string) {
  const api = useApiClient();
  return useQuery<ClientBudget>({
    queryKey: clientBudgetKey(projectId),
    queryFn: ({ signal }) =>
      api.get(`/projects/weddings/${projectId}/budget`, clientBudget, signal),
  });
}

/** One line of it, with each time they were asked about it, the newest first (CP-25, D-323). */
export function useClientBudgetLine(projectId: string, lineId: string) {
  const api = useApiClient();
  return useQuery<ClientBudgetLine>({
    queryKey: [...clientBudgetKey(projectId), lineId],
    queryFn: ({ signal }) =>
      api.get(`/projects/weddings/${projectId}/budget/lines/${lineId}`, clientBudgetLine, signal),
  });
}

/**
 * Have AMPM print their budget and payments as they stand (D-326), and mint a 15-minute link to the PDF: once per
 * press, since every link is written down.
 */
export function useBudgetStatementLink(projectId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, void>({
    mutationFn: async () => {
      const path = `/projects/weddings/${projectId}/budget/statement/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
