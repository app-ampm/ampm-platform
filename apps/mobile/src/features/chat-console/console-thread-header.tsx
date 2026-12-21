import { View } from "react-native";

import type { ConversationView } from "@ampm/core";
import { Avatar, Button, Row, Text } from "@ampm/ui";

import { settledLabel } from "./console.format";
import { TakeButton } from "./take-button";

export interface ConsoleThreadHeaderProps {
  readonly conversation: ConversationView;
  /** Back to the queue: on a phone and a tablet, where the chat has the page to itself. */
  readonly onBack?: (() => void) | undefined;
  /** Opens who the client is in a sheet, where no column shows it. */
  readonly onShowClient?: (() => void) | undefined;
}

/** "Paying for a second month, closed": what it is about, and where it stands once nobody waits. */
function aboutLine(conversation: ConversationView): string {
  const settled = settledLabel(conversation)?.toLowerCase();
  return settled ? `${conversation.subject}, ${settled}` : conversation.subject;
}

/** The client over what they ask about. */
function WhoAndWhat({ conversation }: Pick<ConsoleThreadHeaderProps, "conversation">) {
  return (
    <View className="min-w-0 flex-1">
      <Text
        weight="extrabold"
        accessibilityRole="header"
        numberOfLines={1}
        className="text-lg lg:text-xl"
      >
        {conversation.accountName}
      </Text>
      <Text tone="muted" numberOfLines={2} className="text-sm lg:text-md">
        {aboutLine(conversation)}
      </Text>
    </View>
  );
}

/**
 * Who is writing and what about (Admin-Inbox, Team-Chat), with "I’ll take it" in gold while nobody has
 * the chat: at the right at a desk, across the page on a phone.
 */
export function ConsoleThreadHeader({
  conversation,
  onBack,
  onShowClient,
}: ConsoleThreadHeaderProps) {
  const isPage = onBack !== undefined;
  return (
    <View className="gap-3.5" testID="console-thread-heading">
      <Row gap={3} align="center" className={isPage ? undefined : "border-b border-subtle pb-4"}>
        {onBack ? (
          <Button
            variant="night"
            size="sm"
            icon="arrow-left"
            accessibilityLabel="Back to the inbox"
            onPress={onBack}
            testID="console-back"
          />
        ) : null}
        <Avatar name={conversation.accountName} tone="highlight" />
        <WhoAndWhat conversation={conversation} />
        {isPage ? null : <TakeButton conversation={conversation} />}
        {onShowClient ? (
          <Button
            variant="night"
            size="sm"
            icon="info"
            accessibilityLabel={`About ${conversation.accountName}`}
            onPress={onShowClient}
            testID="console-show-client"
          />
        ) : null}
      </Row>
      {isPage ? <TakeButton conversation={conversation} isFullWidth /> : null}
    </View>
  );
}
