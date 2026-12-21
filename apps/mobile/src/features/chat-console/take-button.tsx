import type { ConversationView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { useConversationOwner } from "./use-conversation-owner";

/**
 * "I’ll take it" (Admin-Inbox): the inbox's one gold button, while nobody has the chat and for staff who
 * may take it; nothing otherwise.
 */
export function TakeButton({
  conversation,
  isFullWidth = false,
}: {
  readonly conversation: ConversationView;
  readonly isFullWidth?: boolean | undefined;
}) {
  const owner = useConversationOwner(conversation);
  if (!owner.canTake) return null;
  return (
    <Button
      size="sm"
      fullWidth={isFullWidth}
      loading={owner.isSaving}
      onPress={owner.take}
      testID="console-take"
    >
      I’ll take it
    </Button>
  );
}
