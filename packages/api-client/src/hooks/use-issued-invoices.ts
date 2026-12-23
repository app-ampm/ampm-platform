import { useMutation } from "@tanstack/react-query";
import {
  documentLinkView,
  weddingPayments,
  type DocumentLinkView,
  type IssuedInvoiceInput,
  type IssuedInvoiceUpdateRequest,
  type WeddingPayments,
} from "@ampm/core";

import { useApiClient } from "../provider";
import {
  usePaymentsWrite,
  useReadPaymentsAgain,
  weddingPaymentsPath,
} from "./use-wedding-payments";

/* AMPM's own invoices for a wedding (TW-81, D-325), read with its milestones: written down, given a PDF, sent. */

/** Write down the invoice of a milestone: a draft the family does not see, until it is sent. */
export function useWriteInvoice(projectId: string, milestoneId: string) {
  return usePaymentsWrite<IssuedInvoiceInput>(projectId, (body) => ({
    method: "POST",
    path: `/milestones/${milestoneId}/invoices`,
    body,
  }));
}

/** Change a draft; of one that was sent, only its notes. */
export function useUpdateInvoice(projectId: string, invoiceId: string) {
  return usePaymentsWrite<IssuedInvoiceUpdateRequest>(projectId, (body) => ({
    method: "PATCH",
    path: `/invoices/${invoiceId}`,
    body,
  }));
}

/** Send one that has its PDF: the family is told at once. */
export function useSendInvoice(projectId: string, invoiceId: string) {
  return usePaymentsWrite<void>(projectId, () => ({
    method: "POST",
    path: `/invoices/${invoiceId}/send`,
  }));
}

/** Cancel one nothing was paid on, and say why. */
export function useCancelInvoice(projectId: string, invoiceId: string) {
  return usePaymentsWrite<{ readonly reason: string }>(projectId, (body) => ({
    method: "POST",
    path: `/invoices/${invoiceId}/cancel`,
    body,
  }));
}

/** Attach its PDF, typed and scanned by the server. A new one is its next version. */
export function useAttachInvoiceFile(projectId: string, invoiceId: string) {
  const api = useApiClient();
  const readAgain = useReadPaymentsAgain(projectId);
  return useMutation<WeddingPayments, Error, { readonly file: BodyInit }>({
    mutationFn: ({ file }) =>
      api.upload(`${weddingPaymentsPath(projectId)}/invoices/${invoiceId}/file`, {
        body: file,
        contentType: "application/octet-stream",
        schema: weddingPayments,
      }),
    onSettled: readAgain,
  });
}

/** Mint a 15-minute link to its PDF. A mutation, since every link is written down: once per press. */
export function useInvoiceFileLink(projectId: string, invoiceId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, void>({
    mutationFn: async () => {
      const path = `${weddingPaymentsPath(projectId)}/invoices/${invoiceId}/file/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
