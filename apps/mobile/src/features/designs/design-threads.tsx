import { View } from "react-native";

import type { DesignThread } from "@ampm/core";
import { LoadMore, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import type { ThreadSide } from "@/features/consultancy/proposal.format";

import { FamilyThread } from "./family-thread";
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

type RowsProps = Pick<DesignThreadsProps, "talk" | "reader" | "canWrite" | "onShow">;

/** Ruled rows on a panel for the team; the family's own stand on the page, apart from each other. */
function Rows({ talk, reader, canWrite, onShow }: RowsProps) {
  const select = ({ comment }: DesignThread): void => {
    if (comment.pin) onShow(comment.pin.pictureId);
    talk.select(comment.id);
  };
  const Row = reader === "ampm" ? FamilyThread : ThreadRow;
  const rows = talk.threads.map((thread) => (
    <Row
      key={thread.comment.id}
      thread={thread}
      isSelected={thread.comment.id === talk.selectedId}
      onSelect={select}
      onReply={canWrite ? () => talk.begin({ kind: "reply", thread }) : undefined}
    />
  ));
  if (reader === "client") return rows;
  return (
    <View role="list" className="border-b border-subtle">
      {rows}
    </View>
  );
}

/**
 * What the family and AMPM say about a version, by the numbers on its pictures, each comment with its answers under it,
 * in the rows of whoever reads it.
 *
 *   <DesignThreads talk={talk} reader="client" canWrite={version.canComment} onShow={showPicture} />
 */
export function DesignThreads({ empty, ...shown }: DesignThreadsProps) {
  const { said, threads } = shown.talk;
  if (said.isPending) return <Skeleton className="h-12 w-3/5" testID="design-comments-loading" />;
  if (said.isError)
    return <SectionError title="Comments" error={said.error} onRetry={said.refetch} />;
  if (threads.length === 0)
    return empty ? (
      <Text tone="muted" testID="design-comments-empty">
        {empty}
      </Text>
    ) : null;
  return (
    <Stack gap={4} testID="design-comments">
      <Rows {...shown} />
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
