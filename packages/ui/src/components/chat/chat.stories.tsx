import { useState } from "react";

import { defineStories } from "../../stories/define";
import { Avatar } from "../avatar";
import { Card } from "../card";
import { Stack } from "../layout";
import { ChatComposer, type ChatComposerProps } from "./chat-composer";
import { MessageBubble } from "./message-bubble";
import { TypingIndicator } from "./typing-indicator";

function ComposerStory({ look, sendLabel }: Pick<ChatComposerProps, "look" | "sendLabel">) {
  const [draft, setDraft] = useState("");
  return (
    <ChatComposer
      value={draft}
      onChangeText={setDraft}
      onSend={() => setDraft("")}
      maxLength={4000}
      look={look}
      sendLabel={sendLabel}
    />
  );
}

export const stories = defineStories({
  title: "Chat",
  stories: [
    {
      name: "A thread",
      description:
        "The reader's own in the chosen brown, set in from the left; the other side's a panel, set in from the right.",
      render: () => (
        <Stack gap={3}>
          <MessageBubble mine body="Can we move the menu tasting to Saturday?" meta="Read, 11:42" />
          <MessageBubble
            mine={false}
            body="Saturday works. The chef has 12:30 or 16:00. Shall I hold 12:30 for six?"
            meta="Ritu, 11:47"
            spokenSender="Ritu said"
          />
          <MessageBubble mine body="Yes please, 12:30." meta="Sent, 11:49" />
          <TypingIndicator name="Ritu" />
        </Stack>
      ),
    },
    {
      name: "Composer",
      description: "Send stays disabled while the message is blank.",
      render: () => <ComposerStory />,
    },
    {
      name: "Under a few comments: who is writing, and a field with a named Send",
      description:
        "From a tablet up, a thread sits on a night card beside the other conversations.",
      render: () => (
        <Card tone="night">
          <Stack gap={4}>
            <MessageBubble
              mine={false}
              body="Shall I tell the chef six?"
              meta="Ritu, 11:47"
              spokenSender="Ritu said"
              avatar={<Avatar name="Ritu Kapoor" size="sm" />}
            />
            <MessageBubble mine body="Yes, six." meta="Read, 11:49" />
            <ComposerStory look="pill" />
          </Stack>
        </Card>
      ),
    },
    {
      name: "The team's answer: a paper card at a desk, a paper footer on a phone",
      description: "The desk's card holds the tools beside a named Send.",
      render: () => (
        <Stack gap={4}>
          <ComposerStory look="desk" sendLabel="Send to Rohit" />
          <Card tone="paper">
            <ComposerStory look="paper" />
          </Card>
        </Stack>
      ),
    },
  ],
});
