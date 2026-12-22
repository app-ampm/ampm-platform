import { ScrollView } from "react-native";
import { useRouter } from "expo-router";

import { useConversations } from "@ampm/api-client";
import { Button, Card, ListItem, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { lastActivity } from "./chat.format";

/** How many of the other conversations stand beside the one that is open. */
const OTHERS_SHOWN = 4;

/** A chat is not where a proposal is accepted: that is said here, beside it, with the way there. */
function TalkingCard() {
  const link = usePageLink();
  return (
    <Card tone="paper" className="gap-3 rounded-3xl md:px-7 md:pb-5 md:pt-5.5">
      <Text variant="heading" accessibilityRole="header" className="text-2xl">
        Chat is for talking
      </Text>
      <Text weight="semibold" className="text-lg">
        A yes in chat doesn’t count as a decision. Open the proposal itself to accept it.
      </Text>
      <Button fullWidth {...link("/portal/requests")} testID="chat-to-enquiries">
        See what needs your yes
      </Button>
    </Card>
  );
}

/** The client's other conversations, and a new one. */
function OtherConversations({ currentId }: { readonly currentId: string | undefined }) {
  const router = useRouter();
  const link = usePageLink();
  const conversations = useConversations({ status: "all" });
  const others = conversations.items.filter(({ id }) => id !== currentId).slice(0, OTHERS_SHOWN);
  return (
    <Card tone="paper" className="rounded-3xl md:px-7 md:pb-5 md:pt-5.5" testID="chat-others">
      <Text variant="heading" accessibilityRole="header" className="pb-2 text-2xl">
        {others.length > 0 ? "You also asked about" : "Something else?"}
      </Text>
      {others.map((conversation, index) => (
        <ListItem
          key={conversation.id}
          tone="plain"
          title={conversation.subject}
          subtitle={lastActivity(conversation, new Date())}
          showChevron
          onPress={() =>
            router.replace({ pathname: "/portal/chat/[id]", params: { id: conversation.id } })
          }
          className={index === 0 ? "border-t-0" : undefined}
          testID={`chat-other-${conversation.id}`}
        />
      ))}
      <Button
        variant="secondary"
        size="sm"
        {...link("/portal/chat/new")}
        className="mt-3"
        testID="chat-new-topic"
      >
        Ask something else
      </Button>
    </Card>
  );
}

export interface ChatSideProps {
  /** The conversation that is open, left out of the list; none on the list of them all. */
  readonly currentId?: string | undefined;
  /** Off where the page is itself the list, or a new conversation. */
  readonly hasOthers?: boolean | undefined;
}

/** Beside the chat at a desk (Portal-Chat): what it is for, and the other conversations. */
export function ChatSide({ currentId, hasOthers = false }: ChatSideProps) {
  return (
    <ScrollView
      className="w-80 shrink-0 grow-0 xl:w-96"
      contentContainerClassName="gap-4.5"
      testID="chat-side"
    >
      <TalkingCard />
      {hasOthers ? <OtherConversations currentId={currentId} /> : null}
    </ScrollView>
  );
}
