import { useMutation, useQuery } from "@tanstack/react-query";
import {
  documentLinkView,
  vendorBankDetails,
  vendorContact,
  vendorNotes,
  type DocumentLinkView,
  type VendorBankDetails,
  type VendorContact,
  type VendorContactRequest,
  type VendorNotes,
  type VendorNotesRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useReadVendorsAgain, VENDORS_PATH, VENDORS_QUERY_KEY } from "./vendor-keys";

/*
 * The parts of a vendor few people read (AC-08.5, D-328). Each has a permission and a route of its own, so a screen
 * asks for one only when its reader holds that permission (`enabled`), and shows nothing of the rest.
 */

interface PartOptions {
  readonly enabled?: boolean;
}

const pathTo = (vendorId: string, part: string): string => `${VENDORS_PATH}/${vendorId}/${part}`;
const keyOf = (vendorId: string, part: string) => [...VENDORS_QUERY_KEY, vendorId, part] as const;

/** Who AMPM rings at a vendor. */
export function useVendorContact(vendorId: string, { enabled = true }: PartOptions = {}) {
  const api = useApiClient();
  return useQuery<VendorContact>({
    queryKey: keyOf(vendorId, "contact"),
    queryFn: ({ signal }) => api.get(pathTo(vendorId, "contact"), vendorContact, signal),
    enabled,
  });
}

/** Write the whole of it: what is left empty is cleared. */
export function useWriteVendorContact(vendorId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<VendorContact, Error, VendorContactRequest>({
    mutationFn: (body) =>
      api.request(pathTo(vendorId, "contact"), { method: "PUT", body, schema: vendorContact }),
    onSettled: readAgain,
  });
}

/** What the team thinks of a vendor: a rating, and notes. */
export function useVendorNotes(vendorId: string, { enabled = true }: PartOptions = {}) {
  const api = useApiClient();
  return useQuery<VendorNotes>({
    queryKey: keyOf(vendorId, "notes"),
    queryFn: ({ signal }) => api.get(pathTo(vendorId, "notes"), vendorNotes, signal),
    enabled,
  });
}

/** Write both: the rating is on the list too, for whoever reads ratings. */
export function useWriteVendorNotes(vendorId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<VendorNotes, Error, VendorNotesRequest>({
    mutationFn: (body) =>
      api.request(pathTo(vendorId, "notes"), { method: "PUT", body, schema: vendorNotes }),
    onSettled: readAgain,
  });
}

/** Whether AMPM has the paper that says where a vendor is paid, and since when. Never what is on it. */
export function useVendorBankDetails(vendorId: string, { enabled = true }: PartOptions = {}) {
  const api = useApiClient();
  return useQuery<VendorBankDetails>({
    queryKey: keyOf(vendorId, "bank-details"),
    queryFn: ({ signal }) => api.get(pathTo(vendorId, "bank-details"), vendorBankDetails, signal),
    enabled,
  });
}

/** Attach that paper: a PDF or a picture of it, typed and scanned by the server. A new one is its next version. */
export function useAttachVendorBankDetails(vendorId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<VendorBankDetails, Error, { readonly file: BodyInit }>({
    mutationFn: ({ file }) =>
      api.upload(pathTo(vendorId, "bank-details/file"), {
        body: file,
        contentType: "application/octet-stream",
        schema: vendorBankDetails,
      }),
    onSettled: readAgain,
  });
}

/** Mint a 15-minute link to it. A mutation, since every opening is written down: once per press. */
export function useVendorBankDetailsLink(vendorId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, void>({
    mutationFn: async () => {
      const path = pathTo(vendorId, "bank-details/link");
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
