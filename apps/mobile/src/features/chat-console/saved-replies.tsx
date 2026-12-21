import { useState } from "react";

import { useChatConsole } from "@ampm/api-client";
import { Button, ListItem, Sheet } from "@ampm/ui";

/**
 * "Saved replies" beside Send (Admin-Inbox; configuration `chat.console`, D-223): the list opens in a
 * sheet, each with its words, and choosing one puts it in the draft to send as it is or change first.
 */
export function SavedReplies({ onPick }: { readonly onPick: (body: string) => void }) {
  const [isOpen, setOpen] = useState(false);
  const replies = useChatConsole().data?.cannedReplies ?? [];
  if (replies.length === 0) return null;
  const pick = (body: string): void => {
    onPick(body);
    setOpen(false);
  };
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        icon="messages"
        onPress={() => setOpen(true)}
        testID="console-saved-replies"
      >
        Saved replies
      </Button>
      <Sheet
        open={isOpen}
        onClose={() => setOpen(false)}
        title="Saved replies"
        testID="console-saved-sheet"
      >
        {replies.map((reply, index) => (
          <ListItem
            key={`${reply.title}-${index}`}
            tone="plain"
            title={reply.title}
            subtitle={reply.body}
            onPress={() => pick(reply.body)}
            testID={`console-saved-${index}`}
          />
        ))}
      </Sheet>
    </>
  );
}
