import { useMutation, useQuery } from "@tanstack/react-query";
import {
  mediaRemovedResponse,
  vendorClientView,
  vendorMediaItem,
  vendorMediaPage,
  type MediaRemovedResponse,
  type VendorClientView,
  type VendorMediaItem,
  type VendorMediaUpdateRequest,
  type VendorMediaVisibility,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { addMedia, type AddMediaInput } from "./add-media";
import { useCursorList } from "./use-cursor-list";
import { useReadVendorsAgain, VENDORS_PATH, VENDORS_QUERY_KEY } from "./vendor-keys";

/*
 * Pictures and film of a vendor's work, and the vendor as a family is shown it (TW-61, D-329). A picture shows on
 * the vendor's page, in the list and in what a family sees, so each change reads the vendors again.
 */

const pathTo = (vendorId: string): string => `${VENDORS_PATH}/${vendorId}/portfolio`;

/** Every picture and video of a vendor's work, with who sees it and whether AMPM may use it. */
export function useVendorPortfolio(
  vendorId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useCursorList<VendorMediaItem>(
    [...VENDORS_QUERY_KEY, vendorId, "portfolio"],
    (cursor, signal) => {
      const after = cursor ? `?cursor=${cursor}` : "";
      return api.get(`${pathTo(vendorId)}${after}`, vendorMediaPage, signal);
    },
    { enabled },
  );
}

/** A vendor exactly as a family is shown it: the same model a wedding's options are made of. */
export function useVendorClientView(vendorId: string) {
  const api = useApiClient();
  return useQuery<VendorClientView>({
    queryKey: [...VENDORS_QUERY_KEY, vendorId, "client-view"],
    queryFn: ({ signal }) =>
      api.get(`${VENDORS_PATH}/${vendorId}/client-view`, vendorClientView, signal),
  });
}

/** A picked picture or video of a vendor's work: never for everyone, as AMPM's website has no vendors. */
export type AddVendorMediaInput = AddMediaInput<VendorMediaVisibility>;

/** Add one: it is registered, then its bytes are sent, checked and scanned. */
export function useAddVendorMedia(vendorId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<VendorMediaItem, Error, AddVendorMediaInput>({
    mutationFn: (input) =>
      addMedia(api, { path: pathTo(vendorId), schema: vendorMediaItem }, input),
    onSettled: readAgain,
  });
}

/** Change its caption, who sees it, or whether AMPM may use it. */
export function useUpdateVendorMedia(vendorId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<
    VendorMediaItem,
    Error,
    { readonly mediaId: string; readonly body: VendorMediaUpdateRequest }
  >({
    mutationFn: ({ mediaId, body }) =>
      api.request(`${pathTo(vendorId)}/${mediaId}`, {
        method: "PATCH",
        body,
        schema: vendorMediaItem,
      }),
    onSettled: readAgain,
  });
}

/** Take one off the vendor. */
export function useDeleteVendorMedia(vendorId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<MediaRemovedResponse, Error, string>({
    mutationFn: (mediaId) =>
      api.request(`${pathTo(vendorId)}/${mediaId}`, {
        method: "DELETE",
        schema: mediaRemovedResponse,
      }),
    onSettled: readAgain,
  });
}
