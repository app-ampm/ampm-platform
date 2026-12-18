import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  legalDocumentAdminList,
  legalDocumentAdminView,
  type LegalDocumentAdminList,
  type LegalDocumentAdminView,
  type LegalDocumentDraftRequest,
  type LegalDocumentUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CONFIGURATIONS_QUERY_KEY } from "./use-configurations";
import { LEGAL_CONSENT_QUERY_KEY } from "./use-legal-consent";

export const LEGAL_DOCUMENTS_QUERY_KEY = ["admin", "legal-documents"] as const;

/*
 * The legal texts in the admin console (D-242). A write refreshes the list; publishing a privacy or
 * terms version also moves `legal.versions`, so the configuration inventory and the signed-in person's
 * own consent status refresh with it (the Super Admin is asked to accept the new version too).
 */

function useRefresh(): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [
      LEGAL_DOCUMENTS_QUERY_KEY,
      CONFIGURATIONS_QUERY_KEY,
      LEGAL_CONSENT_QUERY_KEY,
    ]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

/** Every version of every legal text, drafts first (`GET /admin/legal-documents`). */
export function useLegalDocuments() {
  const api = useApiClient();
  return useQuery<LegalDocumentAdminList>({
    queryKey: LEGAL_DOCUMENTS_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/admin/legal-documents", legalDocumentAdminList, signal),
  });
}

/**
 * Start a draft of a legal text (`POST /admin/legal-documents`); one draft per text at a time.
 *
 *   useCreateLegalDocument().mutate({ kind: "terms", version: "2027-01", body });
 */
export function useCreateLegalDocument() {
  const api = useApiClient();
  const refresh = useRefresh();
  return useMutation<LegalDocumentAdminView, Error, LegalDocumentDraftRequest>({
    mutationFn: (body) =>
      api.request("/admin/legal-documents", {
        method: "POST",
        body,
        schema: legalDocumentAdminView,
      }),
    onSuccess: refresh,
  });
}

/** The draft a change goes to, and its new version and text. */
export interface LegalDocumentChange {
  readonly id: string;
  readonly body: LegalDocumentUpdateRequest;
}

/** Change a draft's version or text (`PATCH /admin/legal-documents/:id`). */
export function useUpdateLegalDocument() {
  const api = useApiClient();
  const refresh = useRefresh();
  return useMutation<LegalDocumentAdminView, Error, LegalDocumentChange>({
    mutationFn: ({ id, body }) =>
      api.request(`/admin/legal-documents/${id}`, {
        method: "PATCH",
        body,
        schema: legalDocumentAdminView,
      }),
    onSuccess: refresh,
  });
}

/** Publish a draft (`POST /admin/legal-documents/:id/publish`); it is in force at once. */
export function usePublishLegalDocument() {
  const api = useApiClient();
  const refresh = useRefresh();
  return useMutation<LegalDocumentAdminView, Error, string>({
    mutationFn: (id) =>
      api.request(`/admin/legal-documents/${id}/publish`, {
        method: "POST",
        schema: legalDocumentAdminView,
      }),
    onSuccess: refresh,
  });
}
