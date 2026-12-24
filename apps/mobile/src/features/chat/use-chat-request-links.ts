import { isFeatureOn, useChatRequests, useMe } from "@ampm/api-client";
import { WEDDINGS_FEATURE, type ConversationRequest } from "@ampm/core";

/**
 * The tracked requests made of a chat's messages, by the message each was made of; none while weddings are
 * switched off, or while they load: the chat needs none of them to be read.
 *
 *   const requestOf = useChatRequestLinks(conversationId);
 *   requestOf(message.id)?.number; // 31
 */
export function useChatRequestLinks(
  conversationId: string,
): (messageId: string) => ConversationRequest | undefined {
  const enabled = isFeatureOn(useMe().data, WEDDINGS_FEATURE);
  const items = useChatRequests(conversationId, { enabled }).data?.items ?? [];
  return (messageId) => items.find((request) => request.messageId === messageId);
}
