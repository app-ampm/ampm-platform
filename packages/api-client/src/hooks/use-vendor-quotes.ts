import { useMutation, useQuery } from "@tanstack/react-query";
import {
  documentLinkView,
  vendorQuote,
  vendorQuoteList,
  vendorWeddingQuotePage,
  type DocumentLinkView,
  type VendorQuote,
  type VendorQuoteCreateInput,
  type VendorQuoteList,
  type VendorQuoteUpdateRequest,
  type VendorWeddingQuote,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";
import { useReadWeddingVendorsAgain, weddingVendorsKey } from "./use-vendor-options";
import { WEDDINGS_PATH } from "./use-weddings";
import { VENDORS_PATH, VENDORS_QUERY_KEY } from "./vendor-keys";

/*
 * What a wedding's vendors ask AMPM for their work (TW-62, D-332), for those who may know AMPM's costs. No client hook
 * reads one.
 */

const quotesPath = (projectId: string) => `${WEDDINGS_PATH}/${projectId}/vendor-quotes`;

interface ReadOptions {
  readonly enabled?: boolean;
}

/** Every quote of a wedding's vendors, each vendor's latest first. Ask only for a reader of vendor quotes. */
export function useVendorQuotes(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<VendorQuoteList>({
    queryKey: [...weddingVendorsKey(projectId), "quotes"],
    queryFn: ({ signal }) => api.get(quotesPath(projectId), vendorQuoteList, signal),
    enabled,
  });
}

/** Write down what a vendor asked for. It is their latest from now on. */
export function useAddVendorQuote(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<VendorQuote, Error, VendorQuoteCreateInput>({
    mutationFn: (body) =>
      api.request(quotesPath(projectId), { method: "POST", body, schema: vendorQuote }),
    onSettled: readAgain,
  });
}

/** Put a quote right: only the fields sent. One behind a price the family was shown is refused. */
export function useUpdateVendorQuote(projectId: string, quoteId: string) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<VendorQuote, Error, VendorQuoteUpdateRequest>({
    mutationFn: (body) =>
      api.request(`${quotesPath(projectId)}/${quoteId}`, {
        method: "PATCH",
        body,
        schema: vendorQuote,
      }),
    onSettled: readAgain,
  });
}

/** Take off one written down by mistake. */
export function useRemoveVendorQuote(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<VendorQuoteList, Error, string>({
    mutationFn: (quoteId) =>
      api.request(`${quotesPath(projectId)}/${quoteId}`, {
        method: "DELETE",
        schema: vendorQuoteList,
      }),
    onSettled: readAgain,
  });
}

/** Keep what the vendor sent with a quote. The server types the file by content and scans it. */
export function useAttachVendorQuoteFile(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<VendorQuote, Error, { readonly quoteId: string; readonly file: BodyInit }>({
    mutationFn: ({ quoteId, file }) =>
      api.upload(`${quotesPath(projectId)}/${quoteId}/file`, {
        body: file,
        contentType: "application/octet-stream",
        schema: vendorQuote,
      }),
    onSettled: readAgain,
  });
}

/** Mint a 15-minute link to what the vendor sent: once per press, since every link is written down. */
export function useVendorQuoteFileLink(projectId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, string>({
    mutationFn: async (quoteId) => {
      const path = `${quotesPath(projectId)}/${quoteId}/file/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}

/** What one vendor asked across the weddings the reader reaches, the newest first (TW-61). */
export function useVendorWeddingQuotes(vendorId: string, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<VendorWeddingQuote>(
    [...VENDORS_QUERY_KEY, vendorId, "quotes"],
    (cursor, signal) => {
      const page = cursor ? `?cursor=${cursor}` : "";
      return api.get(`${VENDORS_PATH}/${vendorId}/quotes${page}`, vendorWeddingQuotePage, signal);
    },
    options,
  );
}
