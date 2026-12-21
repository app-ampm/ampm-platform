import { useConversations, type CursorListOptions } from "@ampm/api-client";

import { viewQuery } from "./console.format";

export interface WaitingChats {
  /** How many clients wait for AMPM's answer; null while that is not known. */
  readonly count: number | null;
  /** More wait than were read. */
  readonly isFloor: boolean;
}

/**
 * How many clients wait for AMPM's answer in the inbox: the one count its title, the menu and the
 * phone's tab all show, read or not and whoever has taken the chat.
 *
 *   const { count } = useWaitingChats({ refetchInterval: 60_000 });
 */
export function useWaitingChats(options: CursorListOptions = {}): WaitingChats {
  const waiting = useConversations(viewQuery("waiting"), options);
  const isKnown = !waiting.isPending && !waiting.isError;
  return { count: isKnown ? waiting.items.length : null, isFloor: waiting.hasMore };
}
