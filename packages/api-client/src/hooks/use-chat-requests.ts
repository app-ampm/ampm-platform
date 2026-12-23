import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  conversationRequest,
  conversationRequestList,
  conversationWeddingList,
  type ConversationRequest,
  type ConversationRequestCreateInput,
  type ConversationRequestList,
  type ConversationWeddingList,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CHAT_QUERY_KEY } from "./chat-keys";
import { readTeamRequestsAgain } from "./use-team-requests";

/*
 * A chat's tracked requests (AC-37.2, D-321), behind the weddings switch: ask for them only with it on. They are
 * read apart from the conversation, whose own answers the apps already installed read strictly.
 */

interface ReadOptions {
  readonly enabled?: boolean | undefined;
}

const chatPath = (id: string, part: string) =>
  `/chat/conversations/${encodeURIComponent(id)}/${part}`;

/** The requests made of this conversation's messages that its reader may open, the latest first. */
export function useChatRequests(id: string, options: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<ConversationRequestList>({
    queryKey: [...CHAT_QUERY_KEY, "requests", id],
    queryFn: ({ signal }) => api.get(chatPath(id, "requests"), conversationRequestList, signal),
    enabled: options.enabled ?? true,
  });
}

/** The weddings a message of this conversation may be a request for; none for a client with no wedding yet. */
export function useChatWeddings(id: string, options: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<ConversationWeddingList>({
    queryKey: [...CHAT_QUERY_KEY, "weddings", id],
    queryFn: ({ signal }) => api.get(chatPath(id, "weddings"), conversationWeddingList, signal),
    enabled: options.enabled ?? true,
  });
}

/**
 * Make a tracked request of a message the client sent.
 *
 *   const make = useMakeChatRequest(conversation.id);
 *   make.mutate({ messageId, requestType: "question", topic: "hotel" });
 */
export function useMakeChatRequest(id: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ConversationRequest, Error, ConversationRequestCreateInput>({
    mutationFn: (body) =>
      api.request(chatPath(id, "requests"), { method: "POST", body, schema: conversationRequest }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEY });
      readTeamRequestsAgain(queryClient);
    },
  });
}
