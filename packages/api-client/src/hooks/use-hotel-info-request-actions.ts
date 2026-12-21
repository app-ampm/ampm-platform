import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  hotelInfoRequestDetail,
  hotelInfoRequestLinkIssued,
  type HotelInfoRequestChangesRequest,
  type HotelInfoRequestCreateRequestInput,
  type HotelInfoRequestDetail,
  type HotelInfoRequestLinkIssued,
  type HotelInfoRequestReissueRequestInput,
  type HotelInfoRequestRejectRequest,
  type HotelInfoRequestReopenRequest,
  type HotelInfoRequestRevokeRequest,
  type HotelInfoRequestShareRecordRequest,
  type HotelInfoRequestUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { HOTEL_INFO_REQUESTS_QUERY_KEY } from "./use-hotel-info-requests";

/*
 * The writes of hotel information requests, the staff side (D-188 §3): create (`hotels.info_requests
 * .create`), and reissue, record a share, edit and revoke (`…update`). Each answer is parsed by its strict
 * core schema; each success refreshes every request read (the inbox, the count to review, a hotel's
 * history and the request's detail share one prefix). The create and reissue answers carry the link,
 * shown once: those mutations keep no answer once the sheet that shows it lets go (`gcTime: 0`), and the
 * link is never put in the query cache.
 */

/** A change to one request: its id and the body the route takes. */
export interface HotelInfoRequestChange<B> {
  readonly requestId: string;
  readonly body: B;
}

/** Refreshes every request read after a write. */
function useRefreshHotelInfoRequests(): () => void {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: HOTEL_INFO_REQUESTS_QUERY_KEY });
}

/** A request route under `/hotels-admin/info-requests/:id`. */
function requestPath(requestId: string, action?: string): string {
  return `/hotels-admin/info-requests/${requestId}${action ? `/${action}` : ""}`;
}

/**
 * Create a request for an existing hotel or a proposed new one, with its link (`POST
 * /hotels-admin/info-requests`). The answer holds the request, the link once and what became of its
 * email (`queued`, `not_requested`, `mode_off`, `mode_test_only` or `failed`). A second live request is a
 * 409 whose message names its reference; `isTest` from anyone but the Super Admin is a 403.
 *
 *   const create = useCreateHotelInfoRequest();
 *   create.mutate({ target: "existing", hotelId, emailIt: true, recipientEmail }, { onSuccess: show });
 */
export function useCreateHotelInfoRequest() {
  const api = useApiClient();
  const refresh = useRefreshHotelInfoRequests();
  return useMutation<HotelInfoRequestLinkIssued, Error, HotelInfoRequestCreateRequestInput>({
    mutationFn: (body) =>
      api.request("/hotels-admin/info-requests", {
        method: "POST",
        body,
        schema: hotelInfoRequestLinkIssued,
      }),
    onSuccess: () => refresh(),
    gcTime: 0,
  });
}

/**
 * Replace a live request's link (`POST …/:id/reissue`): every copy of the old one stops working, and the
 * new one is answered once, emailed when asked. 409 when the request is no longer live, its link has
 * expired, or it changed meanwhile.
 *
 *   const reissue = useReissueHotelInfoRequest();
 *   reissue.mutate({ requestId, body: { emailIt: false } });
 */
export function useReissueHotelInfoRequest() {
  const api = useApiClient();
  const refresh = useRefreshHotelInfoRequests();
  return useMutation<
    HotelInfoRequestLinkIssued,
    Error,
    HotelInfoRequestChange<HotelInfoRequestReissueRequestInput>
  >({
    mutationFn: ({ requestId, body }) =>
      api.request(requestPath(requestId, "reissue"), {
        method: "POST",
        body,
        schema: hotelInfoRequestLinkIssued,
      }),
    onSuccess: () => refresh(),
    gcTime: 0,
  });
}

/**
 * Record that staff passed the link on by hand, and how (`POST …/:id/share-record`): WhatsApp, a copy or
 * another way. The link itself is never sent.
 *
 *   const record = useRecordHotelInfoRequestShare();
 *   record.mutate({ requestId, body: { channel: "copy" } });
 */
export function useRecordHotelInfoRequestShare() {
  const api = useApiClient();
  const refresh = useRefreshHotelInfoRequests();
  return useMutation<
    HotelInfoRequestDetail,
    Error,
    HotelInfoRequestChange<HotelInfoRequestShareRecordRequest>
  >({
    mutationFn: ({ requestId, body }) =>
      api.request(requestPath(requestId, "share-record"), {
        method: "POST",
        body,
        schema: hotelInfoRequestDetail,
      }),
    onSuccess: () => refresh(),
  });
}

/**
 * Edit a live request's label, note or recipient (null clears one), or extend its link by days or to a
 * date (`PATCH …/:id`); a 400 past `maxExtensionDays` names the latest date allowed.
 *
 *   const update = useUpdateHotelInfoRequest();
 *   update.mutate({ requestId, body: { extendDays: 14 } });
 */
export function useUpdateHotelInfoRequest() {
  const api = useApiClient();
  const refresh = useRefreshHotelInfoRequests();
  return useMutation<
    HotelInfoRequestDetail,
    Error,
    HotelInfoRequestChange<HotelInfoRequestUpdateRequest>
  >({
    mutationFn: ({ requestId, body }) =>
      api.request(requestPath(requestId), {
        method: "PATCH",
        body,
        schema: hotelInfoRequestDetail,
      }),
    onSuccess: () => refresh(),
  });
}

/**
 * Revoke an open or changes-requested request, with the reason (`POST …/:id/revoke`): its link stops
 * working. 409 for a submitted, in-review or finished request.
 *
 *   const revoke = useRevokeHotelInfoRequest();
 *   revoke.mutate({ requestId, body: { reason: "Sent to the wrong hotel" } });
 */
export function useRevokeHotelInfoRequest() {
  const api = useApiClient();
  const refresh = useRefreshHotelInfoRequests();
  return useMutation<
    HotelInfoRequestDetail,
    Error,
    HotelInfoRequestChange<HotelInfoRequestRevokeRequest>
  >({
    mutationFn: ({ requestId, body }) =>
      api.request(requestPath(requestId, "revoke"), {
        method: "POST",
        body,
        schema: hotelInfoRequestDetail,
      }),
    onSuccess: () => refresh(),
  });
}

/**
 * Claim a submitted request for review (`POST …/:id/claim`): submitted → in_review, recording you as the
 * reviewer. 409 when the request is not waiting to be reviewed.
 *
 *   const claim = useClaimHotelInfoRequest();
 *   claim.mutate({ requestId });
 */
export function useClaimHotelInfoRequest() {
  const api = useApiClient();
  const refresh = useRefreshHotelInfoRequests();
  return useMutation<HotelInfoRequestDetail, Error, { requestId: string }>({
    mutationFn: ({ requestId }) =>
      api.request(requestPath(requestId, "claim"), {
        method: "POST",
        schema: hotelInfoRequestDetail,
      }),
    onSuccess: () => refresh(),
  });
}

/**
 * Release a claim (`POST …/:id/release`): in_review → submitted, clearing the reviewer. 409 when the
 * request is not in review.
 *
 *   const release = useReleaseHotelInfoRequest();
 *   release.mutate({ requestId });
 */
export function useReleaseHotelInfoRequest() {
  const api = useApiClient();
  const refresh = useRefreshHotelInfoRequests();
  return useMutation<HotelInfoRequestDetail, Error, { requestId: string }>({
    mutationFn: ({ requestId }) =>
      api.request(requestPath(requestId, "release"), {
        method: "POST",
        schema: hotelInfoRequestDetail,
      }),
    onSuccess: () => refresh(),
  });
}

/**
 * Request changes (`POST …/:id/request-changes`): submitted | in_review → changes_requested, with a note
 * the hotel sees in the form. The draft unlocks and the hotel is emailed that changes were requested.
 * 409 when the request cannot be sent back from its status.
 *
 *   const requestChanges = useRequestHotelInfoRequestChanges();
 *   requestChanges.mutate({ requestId, body: { note } });
 */
export function useRequestHotelInfoRequestChanges() {
  const api = useApiClient();
  const refresh = useRefreshHotelInfoRequests();
  return useMutation<
    HotelInfoRequestDetail,
    Error,
    HotelInfoRequestChange<HotelInfoRequestChangesRequest>
  >({
    mutationFn: ({ requestId, body }) =>
      api.request(requestPath(requestId, "request-changes"), {
        method: "POST",
        body,
        schema: hotelInfoRequestDetail,
      }),
    onSuccess: () => refresh(),
  });
}

/**
 * Reject a submitted or in-review request (`POST …/:id/reject`), with an internal reason: the hotel sees
 * only a neutral "AMPM has closed this request" and no email is sent by default. 409 from another status.
 *
 *   const reject = useRejectHotelInfoRequest();
 *   reject.mutate({ requestId, body: { reason } });
 */
export function useRejectHotelInfoRequest() {
  const api = useApiClient();
  const refresh = useRefreshHotelInfoRequests();
  return useMutation<
    HotelInfoRequestDetail,
    Error,
    HotelInfoRequestChange<HotelInfoRequestRejectRequest>
  >({
    mutationFn: ({ requestId, body }) =>
      api.request(requestPath(requestId, "reject"), {
        method: "POST",
        body,
        schema: hotelInfoRequestDetail,
      }),
    onSuccess: () => refresh(),
  });
}

/**
 * Reopen a merged request (`POST …/:id/reopen`): merged → changes_requested, so the hotel can revise it,
 * with a note it reads in the form (null for none). The hotel is emailed and its link works again. 409 when
 * another request is already live for the hotel, the request is not merged, or its link ended for good.
 *
 *   const reopen = useReopenHotelInfoRequest();
 *   reopen.mutate({ requestId, body: { note } });
 */
export function useReopenHotelInfoRequest() {
  const api = useApiClient();
  const refresh = useRefreshHotelInfoRequests();
  return useMutation<
    HotelInfoRequestDetail,
    Error,
    HotelInfoRequestChange<HotelInfoRequestReopenRequest>
  >({
    mutationFn: ({ requestId, body }) =>
      api.request(requestPath(requestId, "reopen"), {
        method: "POST",
        body,
        schema: hotelInfoRequestDetail,
      }),
    onSuccess: () => refresh(),
  });
}

/**
 * Remove a contributor from a live request (`POST …/:id/people/:personId/revoke`): the person's sessions
 * end and their place among the request's people is freed. 404 when the person is not on the request;
 * 409 when the request is closed.
 *
 *   const remove = useRemoveHotelInfoRequestContributor();
 *   remove.mutate({ requestId, personId });
 */
export function useRemoveHotelInfoRequestContributor() {
  const api = useApiClient();
  const refresh = useRefreshHotelInfoRequests();
  return useMutation<HotelInfoRequestDetail, Error, { requestId: string; personId: string }>({
    mutationFn: ({ requestId, personId }) =>
      api.request(`${requestPath(requestId)}/people/${personId}/revoke`, {
        method: "POST",
        schema: hotelInfoRequestDetail,
      }),
    onSuccess: () => refresh(),
  });
}
