import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  guestBatch,
  guestBatchCheck,
  guestBatchPage,
  guestBatchRetried,
  type GuestBatch,
  type GuestBatchCheck,
  type GuestBatchInput,
  type GuestBatchRetried,
  type GuestBatchTryInput,
} from "@ampm/core";
import { z } from "zod";

import { useApiClient } from "../provider";
import {
  guestBatchesPath,
  guestBatchKey,
  guestSendingKey,
  useReadSendingAgain,
  type GuestBatchOf,
} from "./guest-message-keys";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";

/*
 * An invitation on its way to the guests (TW-41, D-372): what would go, sending it, and how far it is. The households'
 * own messages are in `use-guest-messages.ts`.
 */

export type { GuestBatchOf } from "./guest-message-keys";

/** How often a batch on its way is asked after again. */
const WHILE_SENDING_MS = 4_000;

const isOnItsWay = (batch: GuestBatch | undefined): boolean => batch?.state === "sending";

/**
 * What a wedding's guests were sent, the newest first; one invitation's alone when it is given.
 *
 *   const batches = useGuestBatches(projectId, invitation.id);
 */
export function useGuestBatches(
  projectId: string,
  invitationId?: string,
  options: CursorListOptions = {},
) {
  const api = useApiClient();
  return useCursorList<GuestBatch>(
    [...guestSendingKey(projectId), "batches", invitationId ?? null],
    (cursor, signal) => {
      const asked = new URLSearchParams({
        ...(invitationId && { invitationId }),
        ...(cursor && { cursor }),
      });
      return api.get(`${guestBatchesPath(projectId)}?${asked.toString()}`, guestBatchPage, signal);
    },
    options,
  );
}

/** One batch and how many of its messages are where; read again by itself while they go. */
export function useGuestBatch(
  of: GuestBatchOf,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<GuestBatch>({
    queryKey: guestBatchKey(of),
    queryFn: ({ signal }) =>
      api.get(`${guestBatchesPath(of.projectId)}/${of.batchId}`, guestBatch, signal),
    enabled,
    refetchInterval: ({ state }) => (isOnItsWay(state.data) ? WHILE_SENDING_MS : false),
  });
}

/**
 * What a batch would do, before it is sent: how many households, and how each is reached. Null asks nothing yet. What
 * was said of the last choice stays on screen while the next is counted.
 *
 *   const check = useGuestBatchCheck(projectId, request);
 */
export function useGuestBatchCheck(projectId: string, request: GuestBatchInput | null) {
  const api = useApiClient();
  return useQuery<GuestBatchCheck>({
    queryKey: [...guestSendingKey(projectId), "check", request],
    queryFn: ({ signal }) =>
      api.request(`${guestBatchesPath(projectId)}/check`, {
        method: "POST",
        body: request,
        schema: guestBatchCheck,
        signal,
      }),
    enabled: request !== null,
    placeholderData: (before) => before,
    // It is counted anew each time the form opens: the list changes under it.
    staleTime: 0,
    gcTime: 0,
  });
}

/** Send an invitation to the guests, now or at its time. */
export function useSendGuestBatch(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<GuestBatch, Error, GuestBatchInput>({
    mutationFn: (body) =>
      api.request(guestBatchesPath(projectId), { method: "POST", body, schema: guestBatch }),
    onSuccess: (batch) =>
      void queryClient.setQueryData(guestBatchKey({ projectId, batchId: batch.id }), batch),
    onSettled: useReadSendingAgain(projectId),
  });
}

/** Send an invitation's message to yourself, by email, to see it before the guests do. */
export function useTryGuestBatch(projectId: string) {
  const api = useApiClient();
  return useMutation<unknown, Error, GuestBatchTryInput>({
    mutationFn: (body) =>
      api.request(`${guestBatchesPath(projectId)}/try`, {
        method: "POST",
        body,
        schema: z.unknown(),
      }),
  });
}

/** Call off what of a batch has not gone yet. */
export function useCancelGuestBatch({ projectId, batchId }: GuestBatchOf) {
  const api = useApiClient();
  return useMutation<GuestBatch, Error, void>({
    mutationFn: () =>
      api.request(`${guestBatchesPath(projectId)}/${batchId}/cancel`, {
        method: "POST",
        body: {},
        schema: guestBatch,
      }),
    onSettled: useReadSendingAgain(projectId),
  });
}

/** Send again those of a batch that failed; answers how many. */
export function useRetryGuestBatch({ projectId, batchId }: GuestBatchOf) {
  const api = useApiClient();
  return useMutation<GuestBatchRetried, Error, void>({
    mutationFn: () =>
      api.request(`${guestBatchesPath(projectId)}/${batchId}/retry`, {
        method: "POST",
        body: {},
        schema: guestBatchRetried,
      }),
    onSettled: useReadSendingAgain(projectId),
  });
}
