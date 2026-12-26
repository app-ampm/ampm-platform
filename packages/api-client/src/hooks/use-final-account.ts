import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  closingStatementStanding,
  documentLinkView,
  finalAccount,
  type ClosingStatementStanding,
  type DocumentLinkView,
  type FinalAccount,
  type FinalAccountMoveRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import type { LiveReadOptions } from "./use-travel";
import { closingListKey, finalAccountKey, WEDDINGS_PATH } from "./wedding-keys";

/* What a wedding came to in the end (TW-84, D-426): the team's account, and the statement its family gets of it. */

const path = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/final-account`;
const familyPath = (projectId: string): string =>
  `/projects/weddings/${projectId}/closing-statement`;

/**
 * What the wedding comes to now, and what its account said when somebody prepared it. Its figures come from the invoices,
 * the bills and the budget, so it is read again at each opening.
 *
 *   const { data } = useFinalAccount(wedding.id);
 */
export function useFinalAccount(projectId: string, { enabled = true }: LiveReadOptions = {}) {
  const api = useApiClient();
  return useQuery<FinalAccount>({
    queryKey: finalAccountKey(projectId),
    queryFn: ({ signal }) => api.get(path(projectId), finalAccount, signal),
    enabled,
    staleTime: 0,
  });
}

/**
 * Prepare the account, approve it or send it back. It answers with the account as it then stands.
 *
 *   move.mutate({ status: "reconciled", version: account.version });
 */
export function useMoveFinalAccount(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = finalAccountKey(projectId);
  return useMutation<FinalAccount, Error, Omit<FinalAccountMoveRequest, "reason"> & Reason>({
    mutationFn: (body) =>
      api.request(`${path(projectId)}/status`, { method: "PUT", body, schema: finalAccount }),
    onSuccess: (account) => {
      queryClient.setQueryData(queryKey, account);
      // One item of the closing list is the account.
      void queryClient.invalidateQueries({ queryKey: closingListKey(projectId) });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

interface Reason {
  /** Why it goes back; asked for only then. */
  readonly reason?: string;
}

/** Mints a link to a PDF: once per press, since every link is written down. */
function useStatementLink(of: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, void>({
    mutationFn: async () => {
      const link = await api.request(`${of}/link`, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}

/** The closing statement as the family gets it, for the team to look at. */
export const useTeamClosingStatement = (projectId: string) =>
  useStatementLink(`${path(projectId)}/statement`);

/** Whether the family's closing statement is there. */
export function useClosingStatement(projectId: string, { enabled = true }: LiveReadOptions = {}) {
  const api = useApiClient();
  return useQuery<ClosingStatementStanding>({
    queryKey: ["projects", "weddings", projectId, "closing-statement"],
    queryFn: ({ signal }) => api.get(familyPath(projectId), closingStatementStanding, signal),
    enabled,
  });
}

/** The family's own closing statement, as a PDF. */
export const useClosingStatementLink = (projectId: string) =>
  useStatementLink(familyPath(projectId));
