import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  documentLinkView,
  vendorDecisionEvidence,
  vendorOptionItem,
  type DocumentLinkView,
  type VendorDecisionEvidence,
  type VendorDecisionOnBehalfInput,
  type VendorOptionItem,
  type WeddingVendors,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useReadVendorPricesAgain } from "./use-vendor-options";
import { weddingVendorsKey, weddingVendorsPath } from "./vendor-keys";

/*
 * What a family said of a vendor on a call or in a message, written down by AMPM (AC-08.4, P-9, D-330): whose answer it
 * is, and a note of how it came or the message itself.
 */

/** The wedding's vendors with the one just answered as it now is. */
const withAnswered = (vendors: WeddingVendors, answered: VendorOptionItem): WeddingVendors => ({
  ...vendors,
  items: vendors.items.map((item) => (item.id === answered.id ? answered : item)),
});

/**
 * Write the answer down. The vendor stands with it at once; the rest that it moves is read again.
 *
 *   const record = useRecordVendorAnswer(projectId, option.id);
 *   record.mutate({ decision: "selected", decidedBy, comment: "She called at noon" });
 */
export function useRecordVendorAnswer(projectId: string, optionId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const readAgain = useReadVendorPricesAgain(projectId);
  return useMutation<VendorOptionItem, Error, VendorDecisionOnBehalfInput>({
    mutationFn: (body) =>
      api.request(`${weddingVendorsPath(projectId)}/${optionId}/decision`, {
        method: "POST",
        body,
        schema: vendorOptionItem,
      }),
    onSuccess: (answered) =>
      queryClient.setQueryData<WeddingVendors>(
        weddingVendorsKey(projectId),
        (vendors) => vendors && withAnswered(vendors, answered),
      ),
    onSettled: readAgain,
  });
}

/**
 * Keep the family's message with an option they can still answer, then name it in the answer it shows. The server
 * types the file by content and scans it; the family is never shown it.
 */
export function useAddVendorEvidence(projectId: string, optionId: string) {
  const api = useApiClient();
  return useMutation<VendorDecisionEvidence, Error, { readonly file: BodyInit }>({
    mutationFn: ({ file }) =>
      api.upload(`${weddingVendorsPath(projectId)}/${optionId}/evidence`, {
        body: file,
        contentType: "application/octet-stream",
        schema: vendorDecisionEvidence,
      }),
  });
}

/** Mint a 15-minute link to a message kept with an option: once per press, since every link is written down. */
export function useVendorEvidenceLink(projectId: string, optionId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, string>({
    mutationFn: async (documentId) => {
      const path = `${weddingVendorsPath(projectId)}/${optionId}/evidence/${documentId}/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
