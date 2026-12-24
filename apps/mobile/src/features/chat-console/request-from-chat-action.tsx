import { useState } from "react";

import { isFeatureOn, useChatMessages, useMe } from "@ampm/api-client";
import { WEDDINGS_FEATURE, type ConversationView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { useChatRequestLinks } from "@/features/chat/use-chat-request-links";

import { messagesToTrack, useWeddingsToTrackFor } from "./request-from-chat";
import { RequestFromChatSheet } from "./request-from-chat-sheet";
import { useConversationOwner } from "./use-conversation-owner";

/**
 * "Make it a request" beside the chat (D-321), for whoever may change the conversation, while the client has a
 * wedding with AMPM and has written something that is no request yet. Never while weddings are switched off.
 */
export function RequestFromChatAction({
  conversation,
}: {
  readonly conversation: ConversationView;
}) {
  const [open, setOpen] = useState(false);
  const isOn = isFeatureOn(useMe().data, WEDDINGS_FEATURE);
  const { canAssign: mayChange } = useConversationOwner(conversation);
  const weddings = useWeddingsToTrackFor(conversation.id, isOn && mayChange);
  const canMake = weddings.length > 0;
  const messages = useChatMessages(canMake ? conversation.id : null);
  const requestOf = useChatRequestLinks(conversation.id);
  const options = messagesToTrack(messages.items, (id) => requestOf(id) !== undefined);
  if (!canMake || (options.length === 0 && !open)) return null;
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        fullWidth
        onPress={() => setOpen(true)}
        testID="console-make-request"
      >
        Make it a request
      </Button>
      <RequestFromChatSheet
        open={open}
        onClose={() => setOpen(false)}
        {...{ conversation, options, weddings }}
      />
    </>
  );
}
