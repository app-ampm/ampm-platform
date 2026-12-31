import { useMe, useTeamRequestMessages } from "@ampm/api-client";
import type { ClientRequestMessage, StaffClientRequestDetail } from "@ampm/core";
import { LoadMore, MessageBubble, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { dayWords, lineMeta, spokenLine } from "@/features/requests/requests.format";

import { firstNameOf } from "./queue.format";

/** One line since: AMPM's at the right, whoever of the team wrote it, and the family's at the left. */
function Line({ line }: { readonly line: ClientRequestMessage }) {
  const readerId = useMe().data?.principal.userId ?? "";
  return (
    <MessageBubble
      body={line.body}
      mine={line.author.side === "ampm"}
      meta={lineMeta(line, readerId, new Date())}
      spokenSender={spokenLine(line, readerId)}
      testID={`line-${line.id}`}
    />
  );
}

export interface RequestSaidProps {
  readonly request: StaffClientRequestDetail;
}

/** What they asked, as the message it was; who and when alone where its words are the title over it, not said twice. */
function Asked({ request: { title, description, askedBy, askedAt } }: RequestSaidProps) {
  const who = firstNameOf(askedBy.name);
  const meta = `${who}, ${dayWords(askedAt, new Date())}`;
  if (description === title) {
    return (
      <Text tone="muted" className="text-md">
        {meta}
      </Text>
    );
  }
  return (
    <MessageBubble body={description} mine={false} meta={meta} spokenSender={`${who} asked`} />
  );
}

/**
 * What the family asked, in its own words, and all that both sides wrote since, oldest first (AReqTeam). It stands
 * under the request's title.
 *
 *   <RequestSaid request={request} />
 */
export function RequestSaid({ request }: RequestSaidProps) {
  const messages = useTeamRequestMessages(request.id);
  return (
    <Stack gap={3} testID="request-said">
      <Asked request={request} />
      {messages.isPending ? <Skeleton className="h-12 w-3/5 rounded-md" /> : null}
      {messages.isError ? (
        <SectionError
          title="What was said since"
          error={messages.error}
          onRetry={() => void messages.refetch()}
        />
      ) : null}
      {messages.items.map((line) => (
        <Line key={line.id} line={line} />
      ))}
      <LoadMore
        hasMore={messages.hasMore}
        loading={messages.isLoadingMore}
        failed={messages.loadMoreError}
        onLoadMore={messages.loadMore}
        testID="request-said-more"
      />
    </Stack>
  );
}
