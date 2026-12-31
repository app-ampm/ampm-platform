import { useState } from "react";
import { useRouter } from "expo-router";

import { Screen, useBreakpoint, useLayoutAt, type PageLink } from "@ampm/ui";

import { useChatThread } from "@/features/chat/use-chat-thread";
import { INBOX } from "@/navigation/staff-area-list";

import { ConsoleClientPanel, ConsoleClientSheet } from "./console-client-panel";
import { ConsoleComposer } from "./console-composer";
import { DeskConversation, PageConversation } from "./console-conversation";
import { ConsoleColumn, ConsoleFrame } from "./console-frame";
import { consoleHref, type ConsoleView } from "./console-address";

interface ScreenProps {
  readonly conversationId: string;
  readonly view: ConsoleView;
  /** Whom the queue beside it, or the one it was opened from, is searched for. */
  readonly words?: string;
  /** Opened from the Inbox's Everything, where the arrow goes back to. */
  readonly isFromInbox?: boolean | undefined;
}

/** The open chat and who the client is: a column from 1280, a sheet behind a button below that. */
function DeskChat({ conversationId }: Pick<ScreenProps, "conversationId">) {
  const thread = useChatThread(conversationId);
  const hasColumn = useBreakpoint().atLeast("xl");
  const [showClient, setShowClient] = useState(false);
  return (
    <>
      <DeskConversation
        conversationId={conversationId}
        thread={thread}
        onShowClient={hasColumn ? undefined : () => setShowClient(true)}
      />
      {hasColumn ? (
        <ConsoleColumn>
          <ConsoleClientPanel thread={thread} look="cards" />
        </ConsoleColumn>
      ) : (
        <ConsoleClientSheet
          thread={thread}
          open={showClient}
          onClose={() => setShowClient(false)}
        />
      )}
    </>
  );
}

/** From 1024: the queue, the chat and the client side by side (Admin-Inbox). */
function DeskConsole({ conversationId, view, words = "" }: ScreenProps) {
  const router = useRouter();
  const linkInPlace = (id: string): PageLink => ({
    href: consoleHref(view, id, words),
    onPress: () => router.setParams({ id }),
  });
  return (
    <ConsoleFrame view={view} words={words} openId={conversationId} linkTo={linkInPlace}>
      {/* Keyed by the conversation, so a draft never carries to the next. */}
      <DeskChat key={conversationId} conversationId={conversationId} />
    </ConsoleFrame>
  );
}

/** A phone or a tablet (Team-Chat): the chat has the page, the answer its paper footer. */
function PhoneConsole({ conversationId, view, words, isFromInbox = false }: ScreenProps) {
  const router = useRouter();
  const thread = useChatThread(conversationId);
  const [showClient, setShowClient] = useState(false);
  return (
    <Screen
      width="wide"
      scroll={false}
      footerTone="paper"
      footer={thread.conversation.isSuccess ? <ConsoleComposer thread={thread} /> : undefined}
    >
      <PageConversation
        conversationId={conversationId}
        thread={thread}
        onBack={() => router.dismissTo(isFromInbox ? INBOX : consoleHref(view, undefined, words))}
        onShowClient={() => setShowClient(true)}
      />
      <ConsoleClientSheet thread={thread} open={showClient} onClose={() => setShowClient(false)} />
    </Screen>
  );
}

/**
 * One chat of the team's inbox (Admin-Inbox, Team-Chat; W4 slice 4d, D-223), at `/chat/[id]`: read and
 * answer, with saved replies, take it or hand it over, close it, and who the client is beside it.
 * Choosing another in the desk's queue changes the address in place, so Back leaves the inbox rather
 * than walking it.
 */
export function ChatConversationScreen(props: ScreenProps) {
  const isSplit = useLayoutAt("lg");
  return isSplit ? (
    <DeskConsole {...props} />
  ) : (
    <PhoneConsole key={props.conversationId} {...props} />
  );
}
