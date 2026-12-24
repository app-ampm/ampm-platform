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
  /** Right under its title, which a short request is in full: its words are not said twice. */
  readonly isUnderTitle?: boolean | undefined;
}

/**
 * What the family asked, in its own words, and all that both sides wrote since, oldest first (Admin-Requests).
 *
 *   <RequestSaid request={request} />
 */
export function RequestSaid({ request, isUnderTitle = false }: RequestSaidProps) {
  const { id, title, description, askedBy, askedAt } = request;
  const messages = useTeamRequestMessages(id);
  return (
    <Stack gap={4} testID="request-said">
      <Stack gap={1.5}>
        {isUnderTitle && description === title ? null : (
          <Text className="text-lg">{`“${description}”`}</Text>
        )}
        <Text tone="muted" className="text-md">
          {`${firstNameOf(askedBy.name)}, ${dayWords(askedAt, new Date())}`}
        </Text>
      </Stack>
      {messages.isPending ? <Skeleton className="h-12 w-3/5" /> : null}
      {messages.isError ? (
        <SectionError
          title="What was said since"
          error={messages.error}
          onRetry={() => void messages.refetch()}
        />
      ) : null}
      {messages.items.length > 0 ? (
        <Stack gap={3}>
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
      ) : null}
    </Stack>
  );
}
