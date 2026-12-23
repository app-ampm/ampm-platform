import type { CursorListResult } from "@ampm/api-client";
import { isAppError, PROPOSAL_COMMENT_MAX, type ProposalCommentView } from "@ampm/core";
import {
  ChatComposer,
  LoadMore,
  MessageBubble,
  SectionError,
  Skeleton,
  Stack,
  Text,
  useToast,
} from "@ampm/ui";

import { commentMeta, spokenAuthor, type ThreadSide } from "@/features/consultancy/proposal.format";
import { useKeptText } from "@/lib/kept-state";

/** What a field needs to send what is written in it. */
export interface MessageSend {
  readonly isPending: boolean;
  readonly mutate: (
    body: string,
    callbacks: { readonly onSuccess: () => void; readonly onError: (error: Error) => void },
  ) => void;
}

export interface ConversationProps {
  readonly said: CursorListResult<ProposalCommentView>;
  /** Whose side the reader is on: their side's words stand at the right. */
  readonly reader: ThreadSide;
  /** Said while nothing has been. */
  readonly empty: string;
  /** Under it, once nothing more is written; the field is left out then. */
  readonly closed?: string | undefined;
  readonly send: MessageSend;
  readonly placeholder: string;
  /** Names the draft, so it is kept while the page turns; and begins the test ids. */
  readonly name: string;
}

/** What was said, the oldest first, with the way to read more under it. */
function Said({ said, reader, empty, name }: ConversationProps) {
  if (said.isPending) return <Skeleton className="h-12 w-3/5" testID={`${name}-loading`} />;
  if (said.isError)
    return <SectionError title="Messages" error={said.error} onRetry={said.refetch} />;
  if (said.items.length === 0)
    return (
      <Text tone="muted" testID={`${name}-empty`}>
        {empty}
      </Text>
    );
  return (
    <Stack gap={3}>
      {said.items.map((message) => (
        <MessageBubble
          key={message.id}
          body={message.body}
          mine={message.author.side === reader}
          meta={commentMeta(message)}
          spokenSender={spokenAuthor(message, reader)}
          testID={`${name}-${message.id}`}
        />
      ))}
      <LoadMore
        hasMore={said.hasMore}
        loading={said.isLoadingMore}
        failed={said.loadMoreError}
        onLoadMore={said.loadMore}
        label="More messages"
      />
    </Stack>
  );
}

/** The field; the draft clears once the message has arrived, and stays if it did not. */
function WriteBack({ send, placeholder, name }: ConversationProps) {
  const [draft, setDraft] = useKeptText(name);
  const toast = useToast();
  const write = (text: string): void => {
    if (send.isPending) return;
    send.mutate(text, {
      onSuccess: () => setDraft(""),
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "Your message didn’t go. Try again.",
          tone: "danger",
        }),
    });
  };
  return (
    <ChatComposer
      value={draft}
      onChangeText={setDraft}
      onSend={write}
      sending={send.isPending}
      maxLength={PROPOSAL_COMMENT_MAX}
      look="pill"
      placeholder={placeholder}
      testID={`${name}-write`}
    />
  );
}

/**
 * What a family and AMPM say to each other about one thing, and the field to write in while it is open. It takes its
 * colours from the card it stands on.
 *
 *   <Conversation said={useVendorConversation(at)} send={useWriteAboutVendor(at)} reader="client" … />
 */
export function Conversation(props: ConversationProps) {
  const { closed, name } = props;
  return (
    <Stack gap={3} testID={name}>
      <Said {...props} />
      {closed === undefined ? <WriteBack {...props} /> : <Text tone="muted">{closed}</Text>}
    </Stack>
  );
}
