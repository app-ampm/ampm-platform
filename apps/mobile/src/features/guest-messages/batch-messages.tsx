import { useState } from "react";

import { useGuestMessages } from "@ampm/api-client";
import type { GuestBatch, GuestMessageStatus } from "@ampm/core";
import { FilterChip, LoadMore, Section, SectionError, useLayoutAt } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { TableLoading } from "@/features/hotels-admin/table-card";

import { MessageRows } from "./message-rows";

type View = "all" | Extract<GuestMessageStatus, "by_hand" | "failed" | "waiting" | "cancelled">;

interface ViewOption {
  readonly view: View;
  readonly label: string;
  readonly count: number;
}

/** The ways to look at a batch's messages: everyone's, and those that are somewhere. */
function viewsOf({ counts }: GuestBatch): readonly ViewOption[] {
  const views: readonly ViewOption[] = [
    { view: "all", label: "All", count: counts.homes },
    { view: "by_hand", label: "To send by hand", count: counts.byHand },
    { view: "failed", label: "Didn’t arrive", count: counts.failed },
    { view: "waiting", label: "Waiting", count: counts.waiting },
    { view: "cancelled", label: "Not sent", count: counts.cancelled },
  ];
  return views.filter(({ view, count }) => view === "all" || count > 0);
}

interface ChipsProps {
  readonly views: readonly ViewOption[];
  readonly view: View;
  readonly onView: (view: View) => void;
}

function ViewChips({ views, view, onView }: ChipsProps) {
  const isPhone = !useLayoutAt("md");
  if (views.length < 2) return null;
  return (
    <ListTools isRolling={isPhone}>
      {views.map((each) => (
        <FilterChip
          key={each.view}
          label={each.label}
          count={each.count}
          selected={each.view === view}
          onPress={() => onView(each.view)}
          testID={`batch-view-${each.view}`}
        />
      ))}
    </ListTools>
  );
}

export interface BatchMessagesProps {
  readonly projectId: string;
  readonly batch: GuestBatch;
}

/**
 * The households of a batch, each with where its message is: those to send by hand first, where there are any.
 *
 *   <BatchMessages projectId={projectId} batch={batch} />
 */
export function BatchMessages({ projectId, batch }: BatchMessagesProps) {
  const views = viewsOf(batch);
  const [chosen, choose] = useState<View>(batch.counts.byHand > 0 ? "by_hand" : "all");
  // The last one of a view may have been settled: there is nothing left to look at in it.
  const view = views.some((each) => each.view === chosen) ? chosen : "all";
  const messages = useGuestMessages(
    projectId,
    { batchId: batch.id, status: view === "all" ? undefined : view },
    { keepPreviousData: true },
  );
  return (
    <Section title="The homes" testID="batch-messages">
      <ViewChips views={views} view={view} onView={choose} />
      {messages.isPending ? <TableLoading testID="messages-loading" /> : null}
      {messages.isError ? (
        <SectionError title="The messages" error={messages.error} onRetry={messages.refetch} />
      ) : null}
      {messages.items.length > 0 ? (
        <MessageRows projectId={projectId} messages={messages.items} />
      ) : null}
      <LoadMore
        hasMore={messages.hasMore}
        loading={messages.isLoadingMore}
        failed={messages.loadMoreError}
        onLoadMore={messages.loadMore}
        testID="messages-load-more"
      />
    </Section>
  );
}
