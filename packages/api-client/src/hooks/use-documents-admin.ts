import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  documentAccessLinkView,
  documentAdminDetail,
  documentAdminList,
  type DocumentAccessLinkView,
  type DocumentAdminDetail,
  type DocumentAdminView,
  type DocumentsAdminQuery,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList, type CursorListResult } from "./use-cursor-list";

/*
 * TW-44 documents (W7 slice 7d-2, D-238), Super Admin only: one list of every owner's files, each
 * file's access links, and revoking a link still open. A revoke refreshes the file and the list's
 * open-link counts.
 */

export const DOCUMENTS_ADMIN_QUERY_KEY = ["documents-admin", "documents"] as const;

/** The list's filters, without the cursor the hook pages with. */
export type DocumentsAdminFilters = Partial<Omit<DocumentsAdminQuery, "cursor">>;

function documentsPath(filters: DocumentsAdminFilters, cursor: string | undefined): string {
  const params = new URLSearchParams();
  for (const key of ["ownerType", "documentType", "visibility", "q"] as const) {
    const value = filters[key];
    if (value) params.set(key, value);
  }
  if (cursor) params.set("cursor", cursor);
  params.set("limit", String(filters.limit ?? 50));
  return `/documents-admin/documents?${params.toString()}`;
}

/**
 * The latest version of every file, newest first, cursor-paginated (`GET /documents-admin/documents`).
 *
 *   const documents = useDocumentsAdmin({ ownerType: "hotel", q: "menu" });
 */
export function useDocumentsAdmin(
  filters: DocumentsAdminFilters = {},
): CursorListResult<DocumentAdminView> {
  const api = useApiClient();
  return useCursorList(
    [...DOCUMENTS_ADMIN_QUERY_KEY, "list", filters],
    (cursor, signal) => api.get(documentsPath(filters, cursor), documentAdminList, signal),
    { keepPreviousData: true },
  );
}

/** A file and its latest access links (`GET /documents-admin/documents/:id`); idle without an id. */
export function useDocumentAdmin(id: string | null) {
  const api = useApiClient();
  return useQuery<DocumentAdminDetail>({
    queryKey: [...DOCUMENTS_ADMIN_QUERY_KEY, "detail", id],
    queryFn: ({ signal }) =>
      api.get(`/documents-admin/documents/${id ?? ""}`, documentAdminDetail, signal),
    enabled: id !== null,
  });
}

/**
 * Revoke a link still open (`POST /documents-admin/documents/:id/links/:linkId/revoke`).
 *
 *   const revoke = useRevokeDocumentLink(documentId);
 *   revoke.mutate(linkId);
 */
export function useRevokeDocumentLink(documentId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<DocumentAccessLinkView, Error, string>({
    mutationFn: (linkId) =>
      api.request(`/documents-admin/documents/${documentId}/links/${linkId}/revoke`, {
        method: "POST",
        schema: documentAccessLinkView,
      }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: DOCUMENTS_ADMIN_QUERY_KEY });
    },
  });
}
