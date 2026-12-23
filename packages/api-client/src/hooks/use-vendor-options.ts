import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  vendorContact,
  vendorNotes,
  vendorOptionItem,
  vendorOptionList,
  vendorReminderResult,
  vendorWeddingPage,
  weddingVendors,
  type VendorContact,
  type VendorNotes,
  type VendorOptionCancelRequest,
  type VendorOptionItem,
  type VendorOptionList,
  type VendorOptionsCreateInput,
  type VendorOptionsSendRequest,
  type VendorOptionUpdateRequest,
  type VendorReminderResult,
  type VendorWedding,
  type WeddingVendors,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { APPROVALS_QUERY_KEY } from "./approval-keys";
import { budgetKey } from "./use-budget";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./use-weddings";
import { VENDORS_PATH, VENDORS_QUERY_KEY } from "./vendor-keys";

/*
 * The vendors AMPM offers a wedding, as its team works with them (TW-38, D-330). What the family says of one, written
 * down by AMPM, is in `use-vendor-answers`.
 */

/** Everything read about one wedding's vendors hangs under this. */
export const weddingVendorsKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "vendors"] as const;

export const weddingVendorsPath = (projectId: string) => `${WEDDINGS_PATH}/${projectId}/vendors`;

/** After any write, a refused one too: the wedding's vendors, and the weddings on a vendor's own page. */
export function useReadWeddingVendorsAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [weddingVendorsKey(projectId), VENDORS_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

/**
 * After a write that can begin or end the question of a vendor's price (D-332): the vendors, and with them the budget,
 * whose lines say what waits, and the family's approvals.
 */
export function useReadVendorPricesAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  const readVendorsAgain = useReadWeddingVendorsAgain(projectId);
  return () => {
    readVendorsAgain();
    for (const queryKey of [budgetKey(projectId), APPROVALS_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

interface ReadOptions {
  readonly enabled?: boolean;
}

/**
 * Every vendor of a wedding, by what they do, and who can answer for the family. `days` is on each for a reader who
 * may know when a vendor is free.
 *
 *   const vendors = useWeddingVendors(wedding.id).data?.items;
 */
export function useWeddingVendors(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<WeddingVendors>({
    queryKey: weddingVendorsKey(projectId),
    queryFn: ({ signal }) => api.get(weddingVendorsPath(projectId), weddingVendors, signal),
    enabled,
  });
}

/** Offer vendors for one kind of work. The family sees none of them until they are sent. */
export function useOfferVendors(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<VendorOptionList, Error, VendorOptionsCreateInput>({
    mutationFn: (body) =>
      api.request(weddingVendorsPath(projectId), {
        method: "POST",
        body,
        schema: vendorOptionList,
      }),
    onSettled: readAgain,
  });
}

/** Show options to the family: all of those named, or none. */
export function useSendVendorOptions(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<VendorOptionList, Error, VendorOptionsSendRequest>({
    mutationFn: (body) =>
      api.request(`${weddingVendorsPath(projectId)}/send`, {
        method: "POST",
        body,
        schema: vendorOptionList,
      }),
    onSettled: readAgain,
  });
}

/** Tell the family what they have still to choose, all of it at once: once a day, and never the day it was sent. */
export function useRemindAboutVendors(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<VendorReminderResult, Error, void>({
    mutationFn: () =>
      api.request(`${weddingVendorsPath(projectId)}/remind`, {
        method: "POST",
        schema: vendorReminderResult,
      }),
    onSettled: readAgain,
  });
}

/** Change an option: only the fields sent. */
export function useUpdateVendorOption(projectId: string, optionId: string) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<VendorOptionItem, Error, VendorOptionUpdateRequest>({
    mutationFn: (body) =>
      api.request(`${weddingVendorsPath(projectId)}/${optionId}`, {
        method: "PATCH",
        body,
        schema: vendorOptionItem,
      }),
    onSettled: readAgain,
  });
}

/** Take a vendor off the wedding, with a reason only the team reads. A price the family was deciding on ends with it. */
export function useCancelVendorOption(projectId: string, optionId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorPricesAgain(projectId);
  return useMutation<VendorOptionItem, Error, VendorOptionCancelRequest>({
    mutationFn: (body) =>
      api.request(`${weddingVendorsPath(projectId)}/${optionId}/cancel`, {
        method: "POST",
        body,
        schema: vendorOptionItem,
      }),
    onSettled: readAgain,
  });
}

/** Who to ring about this wedding. Ask only for a reader of vendor contacts: anyone else is refused. */
export function useVendorOptionContact(
  projectId: string,
  optionId: string,
  { enabled = true }: ReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<VendorContact>({
    queryKey: [...weddingVendorsKey(projectId), optionId, "contact"],
    queryFn: ({ signal }) =>
      api.get(`${weddingVendorsPath(projectId)}/${optionId}/contact`, vendorContact, signal),
    enabled,
  });
}

/** What the team thinks of the vendor. Ask only for a reader of vendor notes. */
export function useVendorOptionNotes(
  projectId: string,
  optionId: string,
  { enabled = true }: ReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<VendorNotes>({
    queryKey: [...weddingVendorsKey(projectId), optionId, "notes"],
    queryFn: ({ signal }) =>
      api.get(`${weddingVendorsPath(projectId)}/${optionId}/notes`, vendorNotes, signal),
    enabled,
  });
}

/** The weddings a vendor was offered for, of those the reader reaches, the latest first. */
export function useVendorWeddings(vendorId: string, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<VendorWedding>(
    [...VENDORS_QUERY_KEY, vendorId, "weddings"],
    (cursor, signal) => {
      const page = cursor ? `?cursor=${cursor}` : "";
      return api.get(`${VENDORS_PATH}/${vendorId}/weddings${page}`, vendorWeddingPage, signal);
    },
    options,
  );
}
