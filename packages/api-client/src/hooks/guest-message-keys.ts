import { useQueryClient } from "@tanstack/react-query";

import { guestCallsKey } from "./guest-keys";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/* Where a wedding's batches and messages stand, and what is read again after a change (TW-41, TW-54, D-372). */

export const guestBatchesPath = (projectId: string): string =>
  `${WEDDINGS_PATH}/${projectId}/guest-batches`;
export const guestMessagesPath = (projectId: string): string =>
  `${WEDDINGS_PATH}/${projectId}/guest-messages`;
export const guestLinksPath = (projectId: string): string =>
  `${WEDDINGS_PATH}/${projectId}/guest-links`;

/** Everything read about what a wedding's guests were sent hangs under this: the batches and their messages. */
export const guestSendingKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "guest-sending"] as const;
export const guestLinksKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "guest-links"] as const;

/** One batch of one wedding. */
export interface GuestBatchOf {
  readonly projectId: string;
  readonly batchId: string;
}

export const guestBatchKey = ({ projectId, batchId }: GuestBatchOf) =>
  [...guestSendingKey(projectId), "batch", batchId] as const;

/**
 * After any write, a refused one too: a message counts in its batch, a batch gives its households links, and one that
 * did not arrive puts its household on the list of calls.
 */
export function useReadSendingAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  return () => {
    const read = [guestSendingKey(projectId), guestLinksKey(projectId), guestCallsKey(projectId)];
    for (const queryKey of read) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}
