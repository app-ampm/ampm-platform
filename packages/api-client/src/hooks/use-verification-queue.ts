import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import {
  verificationBulkCreateResponse,
  verificationQueuePage,
  type VerificationBulkCreateRequest,
  type VerificationBulkCreateResponse,
  type VerificationQueueItem,
  type VerificationQueuePage,
  type VerificationQueueQuery,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList, type CursorListResult } from "./use-cursor-list";
import { verificationsQueryKey } from "./use-hotel-rates";
import { STAFF_HOTELS_QUERY_KEY } from "./use-staff-hotels";

/** The prefix of every verification queue list, whatever its filters. */
export const VERIFICATION_QUEUE_QUERY_KEY = ["hotels-admin", "verification-queue"] as const;

/** The queue's path with its filters and cursor; the server's default page size. */
export function verificationQueuePath(filters: VerificationQueueFilters, cursor?: string): string {
  const params = new URLSearchParams();
  if (filters.destinationId) params.set("destinationId", filters.destinationId);
  if (filters.fieldGroup) params.set("fieldGroup", filters.fieldGroup);
  if (filters.all) params.set("all", filters.all);
  if (cursor) params.set("cursor", cursor);
  const search = params.toString();
  return `/hotels-admin/verification-queue${search ? `?${search}` : ""}`;
}

export type VerificationQueueFilters = Partial<Omit<VerificationQueueQuery, "cursor" | "limit">>;

export interface VerificationQueueResult extends CursorListResult<VerificationQueueItem> {
  /** The due-soon window the default list used, once the first page has loaded. */
  readonly dueSoonDays: number | undefined;
}

/**
 * What needs re-checking across hotels (`GET /hotels-admin/verification-queue`, TW-24, D-235): each active
 * hotel's newest verification per field group that is stale or due soon, soonest first; `all: "true"`
 * lists every group's newest one.
 *
 *   const queue = useVerificationQueue({ fieldGroup: "rates" }, { enabled: canRead });
 */
export function useVerificationQueue(
  filters: VerificationQueueFilters = {},
  { enabled = true }: { readonly enabled?: boolean } = {},
): VerificationQueueResult {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = [...VERIFICATION_QUEUE_QUERY_KEY, filters];
  const list = useCursorList<VerificationQueueItem>(
    queryKey,
    (cursor, signal) =>
      api.get(verificationQueuePath(filters, cursor), verificationQueuePage, signal),
    { keepPreviousData: true, enabled },
  );
  // The list re-renders this hook when its pages land, so the cached first page is current here.
  const pages = queryClient.getQueryData<InfiniteData<VerificationQueuePage>>(queryKey);
  return { ...list, dueSoonDays: pages?.pages[0]?.dueSoonDays };
}

/**
 * Record a verification for several field groups of one hotel at once, all or nothing
 * (`POST …/verifications/bulk`); refreshes the queue, the hotel's verifications and the catalogue.
 */
export function useRecordVerifications(hotelId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<VerificationBulkCreateResponse, Error, VerificationBulkCreateRequest>({
    mutationFn: (body) =>
      api.request(`/hotels-admin/hotels/${hotelId}/verifications/bulk`, {
        method: "POST",
        body,
        schema: verificationBulkCreateResponse,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: VERIFICATION_QUEUE_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: verificationsQueryKey(hotelId) });
      void queryClient.invalidateQueries({ queryKey: STAFF_HOTELS_QUERY_KEY });
    },
  });
}
