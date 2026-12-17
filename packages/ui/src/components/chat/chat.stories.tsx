import { useState } from "react";

import { defineStories } from "../../stories/define";
import { Stack } from "../layout";
import { ChatComposer } from "./chat-composer";
import { MessageBubble } from "./message-bubble";
import { TypingIndicator } from "./typing-indicator";

function ComposerStory() {
  const [draft, setDraft] = useState("");
  return (
    <ChatComposer
      value={draft}
      onChangeText={setDraft}
      onSend={() => setDraft("")}
      maxLength={4000}
    />
  );
}

export const stories = defineStories({
  title: "Chat",
  stories: [
    {
      name: "A thread",
      description:
        "The reader's own at the right in peacock; the other side's at the left in glass.",
      render: () => (
        <Stack gap={3}>
          <MessageBubble
            mine
            body="Can we move the menu tasting to Saturday?"
            meta="11:42 · Read"
          />
          <MessageBubble
            mine={false}
            body="Saturday works. The chef has 12:30 or 16:00. Shall I hold 12:30 for six?"
            meta="Ritu · 11:47"
            spokenSender="Ritu said"
          />
          <MessageBubble mine body="Yes please, 12:30." meta="11:49 · Sent" />
          <TypingIndicator name="Ritu" />
        </Stack>
      ),
    },
    {
      name: "Composer",
      description: "Send stays disabled while the message is blank.",
      render: () => <ComposerStory />,
    },
  ],
});
