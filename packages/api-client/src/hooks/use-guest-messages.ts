import { useMutation, useQuery } from "@tanstack/react-query";
import {
  guestHandMessage,
  guestMessage,
  guestMessagePage,
  type GuestHandMessage,
  type GuestHandOutcome,
  type GuestMessage,
  type GuestMessageStatus,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { guestMessagesPath, guestSendingKey, useReadSendingAgain } from "./guest-message-keys";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";

/* What each household was sent, and the messages somebody of the team sends by hand (TW-54, D-372). */

/** Which of a wedding's messages: one batch's, one household's, those that are somewhere, or any of the three at once. */
export interface GuestMessagesOf {
  readonly batchId?: string | undefined;
  readonly householdId?: string | undefined;
  readonly status?: GuestMessageStatus | undefined;
}

/**
 * The messages, the newest first.
 *
 *   const failed = useGuestMessages(projectId, { status: "failed" });
 */
export function useGuestMessages(
  projectId: string,
  { batchId, householdId, status }: GuestMessagesOf,
  options: CursorListOptions = {},
) {
  const api = useApiClient();
  return useCursorList<GuestMessage>(
    [...guestSendingKey(projectId), "messages", { batchId, householdId, status }],
    (cursor, signal) => {
      const asked = new URLSearchParams({
        ...(batchId && { batchId }),
        ...(householdId && { householdId }),
        ...(status && { status }),
        ...(cursor && { cursor }),
      });
      const path = `${guestMessagesPath(projectId)}?${asked.toString()}`;
      return api.get(path, guestMessagePage, signal);
    },
    options,
  );
}

/**
 * The number and the words of a message to send by hand; null asks nothing. The household's own link is in them, so
 * they are not kept once nobody looks at them.
 *
 *   const { data: hand } = useGuestHandMessage(projectId, isOpen ? message.id : null);
 */
export function useGuestHandMessage(projectId: string, messageId: string | null) {
  const api = useApiClient();
  return useQuery<GuestHandMessage>({
    queryKey: [...guestSendingKey(projectId), "by-hand", messageId],
    queryFn: ({ signal }) =>
      api.get(`${guestMessagesPath(projectId)}/${messageId}/by-hand`, guestHandMessage, signal),
    enabled: messageId !== null,
    staleTime: 0,
    gcTime: 0,
  });
}

/** Say what came of a message sent by hand: it went, the number is wrong, or neither after all. */
export function useSettleGuestMessage(projectId: string, messageId: string) {
  const api = useApiClient();
  return useMutation<GuestMessage, Error, GuestHandOutcome["outcome"]>({
    mutationFn: (outcome) =>
      api.request(`${guestMessagesPath(projectId)}/${messageId}/by-hand`, {
        method: "POST",
        body: { outcome },
        schema: guestMessage,
      }),
    onSettled: useReadSendingAgain(projectId),
  });
}
