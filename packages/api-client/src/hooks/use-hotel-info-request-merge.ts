import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  hotelMergePreview,
  hotelMergeSummary,
  type HotelChannelConfirmRequest,
  type HotelMergePreview,
  type HotelMergeRequest,
  type HotelMergeSummary,
  type HotelReviewDraftRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { HOTEL_INFO_REQUESTS_QUERY_KEY } from "./use-hotel-info-requests";
import { STAFF_HOTELS_QUERY_KEY } from "./use-staff-hotels";

/*
 * The merge of a hotel information request, the staff side (D-198; plan §4.6, §7.2), for TW-100's
 * four-column review: the preview as a query (a POST that writes nothing), the review draft and a contact
 * channel's confirmation, each answering the preview again (put straight into the cache), and the merge,
 * which refreshes every request read and the staff hotel lists. Each answer is parsed by its strict core
 * schema.
 */

/** The key of one request's merge preview. */
export function hotelMergePreviewQueryKey(requestId: string) {
  return [...HOTEL_INFO_REQUESTS_QUERY_KEY, "merge-preview", requestId] as const;
}

const mergePath = (requestId: string, action: string): string =>
  `/hotels-admin/info-requests/${requestId}/${action}`;

/** Puts an answered preview in the cache, for the review to show at once. */
function useKeepPreview(): (preview: HotelMergePreview) => void {
  const queryClient = useQueryClient();
  return (preview) =>
    queryClient.setQueryData(hotelMergePreviewQueryKey(preview.requestId), preview);
}

/**
 * The review as it stands (`POST …/:id/merge-preview`): every item with what AMPM has and what the hotel
 * says, the warnings, what still blocks Apply, the draft and its version, and the plan hash Apply sends
 * back. Needs the request in review (409 otherwise) and the full view (SA, HT). Waits while `requestId`
 * is null.
 *
 *   const preview = useHotelMergePreview(request.id, { enabled: request.status === "in_review" });
 */
export function useHotelMergePreview(
  requestId: string | null,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<HotelMergePreview>({
    queryKey: hotelMergePreviewQueryKey(requestId ?? ""),
    queryFn: ({ signal }) =>
      api.request(mergePath(requestId ?? "", "merge-preview"), {
        method: "POST",
        schema: hotelMergePreview,
        signal,
      }),
    enabled: enabled && requestId !== null,
  });
}

/**
 * Save the whole review draft over the version it was read at (`PUT …/:id/review-draft`); answers the
 * preview again. 409 when a colleague saved meanwhile: reload the preview and decide again.
 *
 *   const save = useSaveHotelReviewDraft();
 *   save.mutate({ requestId, body: { baseVersion: preview.reviewVersion, draft } });
 */
export function useSaveHotelReviewDraft() {
  const api = useApiClient();
  const keep = useKeepPreview();
  return useMutation<
    HotelMergePreview,
    Error,
    { readonly requestId: string; readonly body: HotelReviewDraftRequest }
  >({
    mutationFn: ({ requestId, body }) =>
      api.request(mergePath(requestId, "review-draft"), {
        method: "PUT",
        body,
        schema: hotelMergePreview,
      }),
    onSuccess: keep,
  });
}

/**
 * Record that a contact's changed channel was confirmed by telephone (`POST …/:id/contacts/:rowRef/
 * confirm-channel`), bound to the value confirmed; answers the preview again. 409 when the value changed.
 *
 *   const confirm = useConfirmHotelContactChannel();
 *   confirm.mutate({ requestId, rowRef: 0, body: { valueHash, method: "called_switchboard" } });
 */
export function useConfirmHotelContactChannel() {
  const api = useApiClient();
  const keep = useKeepPreview();
  return useMutation<
    HotelMergePreview,
    Error,
    {
      readonly requestId: string;
      readonly rowRef: number;
      readonly body: HotelChannelConfirmRequest;
    }
  >({
    mutationFn: ({ requestId, rowRef, body }) =>
      api.request(mergePath(requestId, `contacts/${rowRef}/confirm-channel`), {
        method: "POST",
        body,
        schema: hotelMergePreview,
      }),
    onSuccess: keep,
  });
}

/**
 * Apply the reviewed plan (`POST …/:id/merge`, `hotels.info_requests.approve` and every key it writes):
 * the plan hash and what the review saw. Answers the merge's summary; the same plan again answers it
 * again. 409 when the catalogue or the review changed since the preview (the details name what), or
 * something still blocks Apply.
 *
 *   const merge = useMergeHotelInfoRequest();
 *   merge.mutate({ requestId, body: { planHash: preview.planHash, seen: preview.seen } });
 */
export function useMergeHotelInfoRequest() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<
    HotelMergeSummary,
    Error,
    { readonly requestId: string; readonly body: HotelMergeRequest }
  >({
    mutationFn: ({ requestId, body }) =>
      api.request(mergePath(requestId, "merge"), {
        method: "POST",
        body,
        schema: hotelMergeSummary,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HOTEL_INFO_REQUESTS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: STAFF_HOTELS_QUERY_KEY });
    },
  });
}
