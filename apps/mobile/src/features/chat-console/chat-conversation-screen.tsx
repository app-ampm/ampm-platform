import { useState } from "react";
import { useRouter } from "expo-router";

import { Button, Columns, Screen, ScreenHeader, Sheet, useLayoutAt } from "@ampm/ui";

import { useChatThread } from "@/features/chat/use-chat-thread";

import { ConsoleClientPanel } from "./console-client-panel";
import { ConsoleConversation } from "./console-conversation";
import { ConsoleQueue } from "./console-queue";
import { ConsoleComposer } from "./console-thread";
import { consoleHref, type ConsoleView } from "./console.format";

interface ScreenProps {
  readonly conversationId: string;
  readonly view: ConsoleView;
}

/** The open conversation's column; keyed by the conversation, so a draft never carries to the next. */
function DesktopConversation({ conversationId }: { readonly conversationId: string }) {
  const thread = useChatThread(conversationId);
  return <ConsoleConversation conversationId={conversationId} thread={thread} withComposer />;
}

/** From 1024: the queue, the conversation with its composer, and the client panel, side by side. */
function DesktopConsole({ conversationId, view }: ScreenProps) {
  const router = useRouter();
  return (
    <Screen width="wide" scroll={false}>
      <Columns ratios={[1, 1.6, 0.8]} gap={3.5} className="flex-1" testID="console-columns">
        <ConsoleQueue
          view={view}
          openId={conversationId}
          onOpen={(id) => router.setParams({ id })}
          inPanel
        />
        <DesktopConversation key={conversationId} conversationId={conversationId} />
        <ConsoleClientPanel
          conversationId={conversationId}
          onOpenEnquiry={(id) => router.push(`/enquiries/${id}`)}
        />
      </Columns>
    </Screen>
  );
}

/** The page's header: back to the queue (with its view), and the client panel's sheet. */
function PhoneHeader({
  view,
  onShowClient,
}: {
  readonly view: ConsoleView;
  readonly onShowClient: () => void;
}) {
  const router = useRouter();
  return (
    <ScreenHeader
      title="Conversation"
      onBack={() => router.dismissTo(consoleHref(view))}
      backLabel="Back to live chat"
      actions={
        <Button variant="night" size="sm" onPress={onShowClient} testID="console-show-client">
          Client
        </Button>
      }
    />
  );
}

/** A phone or a tablet: the conversation's page, the composer in the footer, the client panel in a sheet. */
function PhoneConsole({ conversationId, view }: ScreenProps) {
  const router = useRouter();
  const thread = useChatThread(conversationId);
  const [showClient, setShowClient] = useState(false);
  const loaded = thread.conversation.isSuccess;
  return (
    <Screen
      width="wide"
      scroll={false}
      header={<PhoneHeader view={view} onShowClient={() => setShowClient(true)} />}
      footer={loaded ? <ConsoleComposer thread={thread} /> : undefined}
    >
      <ConsoleConversation conversationId={conversationId} thread={thread} withComposer={false} />
      <Sheet
        open={showClient}
        onClose={() => setShowClient(false)}
        title="Client"
        testID="console-client-sheet"
      >
        <ConsoleClientPanel
          conversationId={conversationId}
          onOpenEnquiry={(id) => router.push(`/enquiries/${id}`)}
        />
      </Sheet>
    </Screen>
  );
}

/**
 * One conversation in TW-98 (W4 slice 4d, D-223), at `/chat/[id]`: read and reply, with canned replies,
 * assign or transfer, close, and the client's context beside it. Choosing another conversation in the
 * desktop's queue changes the address in place, so Back leaves the console rather than walking it.
 */
export function ChatConversationScreen(props: ScreenProps) {
  const isSplit = useLayoutAt("lg");
  return isSplit ? (
    <DesktopConsole {...props} />
  ) : (
    <PhoneConsole key={props.conversationId} {...props} />
  );
}
