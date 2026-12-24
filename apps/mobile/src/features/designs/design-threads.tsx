import type { DesignThread } from "@ampm/core";
import { LoadMore, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import type { ThreadSide } from "@/features/consultancy/proposal.format";

import { ThreadRow } from "./thread-row";
import type { DesignTalk } from "./use-design-talk";

export interface DesignThreadsProps {
  readonly talk: DesignTalk;
  readonly reader: ThreadSide;
  /** Said while nobody has written anything; left out where the page says enough without it. */
  readonly empty?: string | undefined;
  /** Whether the reader can answer. */
  readonly canWrite: boolean;
  /** Shows the picture a comment points at, when another is on. */
  readonly onShow: (pictureId: string) => void;
}

/**
 * What the family and AMPM say about a version, by the numbers on its pictures, each comment with its answers under it.
 *
 *   <DesignThreads talk={talk} reader="client" canWrite={version.canComment} onShow={showPicture} />
 */
export function DesignThreads({ talk, reader, empty, canWrite, onShow }: DesignThreadsProps) {
  const { said, threads, selectedId } = talk;
  if (said.isPending) return <Skeleton className="h-12 w-3/5" testID="design-comments-loading" />;
  if (said.isError)
    return <SectionError title="Comments" error={said.error} onRetry={said.refetch} />;
  if (threads.length === 0)
    return empty ? (
      <Text tone="muted" testID="design-comments-empty">
        {empty}
      </Text>
    ) : null;
  const select = ({ comment }: DesignThread): void => {
    if (comment.pin) onShow(comment.pin.pictureId);
    talk.select(comment.id);
  };
  return (
    <Stack gap={4} testID="design-comments">
      {threads.map((thread) => (
        <ThreadRow
          key={thread.comment.id}
          thread={thread}
          reader={reader}
          isSelected={thread.comment.id === selectedId}
          onSelect={select}
          onReply={canWrite ? () => talk.begin({ kind: "reply", thread }) : undefined}
        />
      ))}
      <LoadMore
        hasMore={said.hasMore}
        loading={said.isLoadingMore}
        failed={said.loadMoreError}
        onLoadMore={said.loadMore}
        label="More comments"
        testID="design-comments-more"
      />
    </Stack>
  );
}
