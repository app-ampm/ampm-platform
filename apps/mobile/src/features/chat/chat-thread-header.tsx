import { View } from "react-native";
import { useRouter } from "expo-router";

import type { ConversationView } from "@ampm/core";
import { Avatar, Button, Row, Text } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { answeringName } from "./chat.format";

export interface ChatThreadHeaderProps {
  readonly conversation: ConversationView | undefined;
  readonly onClose: () => void;
}

/** "Your hotel request, closed" under the name: what it is about, and that it is over when it is. */
function aboutLine(conversation: ConversationView | undefined): string {
  if (!conversation) return "One moment";
  return conversation.status === "closed"
    ? `${conversation.subject}, closed`
    : conversation.subject;
}

/** Who is answering, over what it is about. */
function WhoAndWhat({ conversation }: Pick<ChatThreadHeaderProps, "conversation">) {
  const { isWide } = useWindowClass();
  return (
    <View className="min-w-0 flex-1">
      <Text
        variant={isWide ? "heading" : "body"}
        weight={isWide ? undefined : "extrabold"}
        accessibilityRole="header"
        numberOfLines={1}
        className="text-lg md:text-2xl lg:text-3xl"
      >
        {answeringName(conversation)}
      </Text>
      <Text tone="muted" numberOfLines={1} className="text-sm md:text-md">
        {aboutLine(conversation)}
      </Text>
    </View>
  );
}

/**
 * Who at AMPM is answering and what about: beside the round arrow on a phone (App-Chat), and at the head
 * of the chat's own card at a desk (Portal-Chat). Closing it is a quiet button while it is open.
 */
export function ChatThreadHeader({ conversation, onClose }: ChatThreadHeaderProps) {
  const router = useRouter();
  const { isWide } = useWindowClass();
  const back = (): void => (router.canGoBack() ? router.back() : router.replace("/portal/chat"));
  return (
    <Row
      gap={isWide ? 3.5 : 3}
      align="center"
      className="md:border-b md:border-subtle md:pb-4"
      testID="thread-header"
    >
      {isWide ? null : (
        <Button
          variant="night"
          size="sm"
          icon="arrow-left"
          accessibilityLabel="Back"
          onPress={back}
        />
      )}
      <Avatar
        name={answeringName(conversation)}
        size={isWide ? "lg" : "md"}
        tone={isWide ? "brand" : "highlight"}
      />
      <WhoAndWhat conversation={conversation} />
      {conversation && conversation.status !== "closed" ? (
        <Button
          variant="ghost"
          size="sm"
          onPress={onClose}
          accessibilityLabel="Close this conversation"
          testID="thread-close"
        >
          Close
        </Button>
      ) : null}
    </Row>
  );
}
