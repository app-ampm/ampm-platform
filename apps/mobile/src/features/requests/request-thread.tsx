import { useClientRequestMessages, useReplyToRequest } from "@ampm/api-client";
import {
  CLIENT_REQUEST_TEXT_MAX,
  isAppError,
  type ClientRequestDetail,
  type ClientRequestMessage,
} from "@ampm/core";
import {
  Button,
  ChatComposer,
  LoadMore,
  MessageBubble,
  Section,
  SectionError,
  Skeleton,
  Stack,
  Text,
  useToast,
} from "@ampm/ui";

import { WaitingWords } from "@/components/waiting-words";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useKeptText } from "@/lib/kept-state";
import { usePageLink } from "@/navigation/use-page-link";

import { askHref, isWaitingForThem, lineMeta, spokenLine } from "./requests.format";

interface RequestOf {
  readonly request: ClientRequestDetail;
}

/** One line: the family's at the right, whoever of them wrote it, and AMPM's at the left. */
function Line({ line }: { readonly line: Omit<ClientRequestMessage, "id"> & { id: string } }) {
  const readerId = useReaderId();
  const { author, body } = line;
  return (
    <MessageBubble
      body={body}
      mine={author.side === "client"}
      meta={lineMeta(line, readerId, new Date())}
      spokenSender={spokenLine(line, readerId)}
      testID={`line-${line.id}`}
    />
  );
}

/** What they asked, in their own words: the thread's first line. */
const askedIn = ({ id, description, askedBy, askedAt }: ClientRequestDetail) => ({
  id,
  body: description,
  author: { ...askedBy, side: "client" as const },
  createdAt: askedAt,
});

/** What was asked and all that was said about it since, oldest first. */
function Lines({ request }: RequestOf) {
  const messages = useClientRequestMessages(request.id);
  return (
    <Stack gap={2.5} testID="request-thread">
      <Line line={askedIn(request)} />
      {messages.isPending ? <Skeleton className="h-16 w-4/5 rounded-md" /> : null}
      {messages.isError ? (
        <SectionError
          title="What was said since"
          error={messages.error}
          onRetry={() => void messages.refetch()}
        />
      ) : null}
      {messages.items.map((message) => (
        <Line key={message.id} line={message} />
      ))}
      <LoadMore
        hasMore={messages.hasMore}
        loading={messages.isLoadingMore}
        failed={messages.loadMoreError}
        onLoadMore={messages.loadMore}
        testID="request-thread-more"
      />
    </Stack>
  );
}

/** Finished, nothing more is written in it: the way to ask for something else. */
function Finished({ request }: RequestOf) {
  const link = usePageLink();
  return (
    <Stack gap={3} testID="request-finished">
      <Text tone="muted">This request is finished.</Text>
      <Button
        variant="secondary"
        {...link(askHref({ weddingId: request.wedding.id }))}
        className="self-stretch md:self-start"
        testID="request-ask-again"
      >
        Ask for something else
      </Button>
    </Stack>
  );
}

interface ReplyProps extends RequestOf {
  /** Whoever has it, by first name. */
  readonly who: string;
}

/** The field the family writes back in; the draft clears once AMPM has it, and stays if it could not be sent. */
function Reply({ request, who }: ReplyProps) {
  const [draft, setDraft] = useKeptText(`request-${request.id}`);
  const toast = useToast();
  const reply = useReplyToRequest(request.id);
  const send = (text: string): void => {
    if (reply.isPending) return;
    reply.mutate(text, {
      onSuccess: () => setDraft(""),
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "Your message didn’t reach us. Try again.",
          tone: "danger",
        }),
    });
  };
  return (
    <ChatComposer
      value={draft}
      onChangeText={setDraft}
      onSend={send}
      sending={reply.isPending}
      maxLength={CLIENT_REQUEST_TEXT_MAX}
      look="pill"
      placeholder={`Write to ${who}`}
      testID="request-reply"
    />
  );
}

/**
 * The talk about a request, from what was asked on, and under it the field to write back in (ARequest); once it is
 * finished, the way to ask for something else.
 *
 *   <RequestThread request={request} who="Ritu" />
 */
export function RequestThread({ request, who }: ReplyProps) {
  return (
    <Section
      title="What’s been said"
      trailing={isWaitingForThem(request) ? <WaitingWords>Answer this</WaitingWords> : undefined}
    >
      <Lines request={request} />
      {request.canReply ? <Reply request={request} who={who} /> : <Finished request={request} />}
    </Section>
  );
}
