import { useClientRequestMessages, useReplyToRequest } from "@ampm/api-client";
import {
  CLIENT_REQUEST_TEXT_MAX,
  isAppError,
  type ClientRequestDetail,
  type ClientRequestMessage,
} from "@ampm/core";
import {
  Avatar,
  Button,
  ChatComposer,
  LoadMore,
  MessageBubble,
  SectionError,
  Skeleton,
  Stack,
  Text,
  useToast,
} from "@ampm/ui";

import { useReaderId } from "@/features/approvals/use-reader-id";
import { useKeptText } from "@/lib/kept-state";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { askHref, lineMeta, spokenLine } from "./requests.format";

interface RequestOf {
  readonly request: ClientRequestDetail;
}

/** One line: the family's at the right, whoever of them wrote it, and AMPM's at the left. */
function Line({ line }: { readonly line: Omit<ClientRequestMessage, "id"> & { id: string } }) {
  const { isWide } = useWindowClass();
  const readerId = useReaderId();
  const { author, body } = line;
  return (
    <MessageBubble
      body={body}
      mine={author.side === "client"}
      meta={lineMeta(line, readerId, new Date())}
      spokenSender={spokenLine(line, readerId)}
      avatar={isWide ? <Avatar name={author.name} tone="brand" /> : undefined}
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

/**
 * What was asked and all that was said about it since, oldest first (App-Request, Portal-Request).
 *
 *   <RequestThread request={request} />
 */
export function RequestThread({ request }: RequestOf) {
  const messages = useClientRequestMessages(request.id);
  return (
    <Stack gap={3} testID="request-thread">
      <Line line={askedIn(request)} />
      {messages.isPending ? <Skeleton className="h-12 w-3/5" /> : null}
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
        icon="plus"
        {...link(askHref({ weddingId: request.wedding.id }))}
        className="self-stretch md:self-start"
        testID="request-ask-again"
      >
        Ask for something else
      </Button>
    </Stack>
  );
}

export interface RequestReplyProps extends RequestOf {
  /** Whoever has it, by first name. */
  readonly who: string;
  /** Told when they start to write and when a line has gone, so the page can keep the last one in sight. */
  readonly onWrite?: (() => void) | undefined;
}

/**
 * The field the family writes back in; the draft clears once AMPM has it, and stays if it could not be sent.
 *
 *   <RequestReply request={request} who="Ritu" />
 */
export function RequestReply({ request, who, onWrite }: RequestReplyProps) {
  const { isWide } = useWindowClass();
  const [draft, setDraft] = useKeptText(`request-${request.id}`);
  const toast = useToast();
  const reply = useReplyToRequest(request.id);
  if (!request.canReply) return <Finished request={request} />;
  const send = (text: string): void => {
    if (reply.isPending) return;
    reply.mutate(text, {
      onSuccess: () => {
        setDraft("");
        onWrite?.();
      },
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
      onFocus={onWrite}
      sending={reply.isPending}
      maxLength={CLIENT_REQUEST_TEXT_MAX}
      look={isWide ? "pill" : "bar"}
      placeholder={isWide ? `Write to ${who}` : `Reply to ${who}`}
      testID="request-reply"
    />
  );
}
