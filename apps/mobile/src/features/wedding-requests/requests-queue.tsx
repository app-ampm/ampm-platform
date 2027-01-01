import { useState, type ReactNode } from "react";

import { useTeamRequests, type CursorListResult } from "@ampm/api-client";
import type { StaffClientRequest, StaffClientRequestCounts, StaffRequestView } from "@ampm/core";
import {
  Columns,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Skeleton,
  Stack,
  useLayoutAt,
} from "@ampm/ui";

import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { QueueChips } from "./queue-chips";
import { QueueRows, type QueueRowsProps } from "./queue-rows";
import { noneIn, teamRequestHref } from "./queue.format";
import { RequestBeside } from "./request-beside";
import { useTeamRequestPermissions } from "./use-team-request-permissions";

type Requests = CursorListResult<StaffClientRequest>;

/** The list's rows while they load. */
export function RequestsLoading() {
  return (
    <Stack gap={4} testID="requests-loading">
      <Skeleton className="h-12 w-full rounded-md" />
      <Skeleton className="h-12 w-full rounded-md" />
      <Skeleton className="h-12 w-full rounded-md" />
    </Stack>
  );
}

interface FrameProps {
  readonly chips: ReactNode;
  readonly list: ReactNode;
  /** The open request; what the page has to say instead while there is none. */
  readonly beside?: ReactNode;
}

/** The chips over the list, and from 1280 the open request at their right. */
function Frame({ chips, list, beside }: FrameProps) {
  const isSplit = useLayoutAt("xl");
  if (!isSplit) {
    return (
      <Stack gap={5}>
        {chips}
        {list ?? beside}
      </Stack>
    );
  }
  return (
    <Columns ratios={[1, 2.1]} gap={9} align="start" testID="requests-split">
      <Stack gap={5.5}>
        {chips}
        {list}
      </Stack>
      {beside ?? null}
    </Columns>
  );
}

interface ListProps extends QueueRowsProps {
  readonly answer: Requests;
}

/** The rows, and the way to more of them. */
function List({ answer, ...rows }: ListProps) {
  return (
    <Stack gap={4.5}>
      <QueueRows {...rows} />
      <LoadMore
        hasMore={answer.hasMore}
        loading={answer.isLoadingMore}
        failed={answer.loadMoreError}
        onLoadMore={answer.loadMore}
        testID="requests-load-more"
      />
    </Stack>
  );
}

interface NoListProps extends Pick<QueueRowsProps, "view"> {
  readonly answer: Requests;
  readonly isSearched: boolean;
}

/** Why there is no list: it can't be read, nothing matches what is searched for, or it holds none. */
function NoList({ answer, view, isSearched }: NoListProps) {
  const goToSignIn = useGoToSignIn();
  if (answer.isError) {
    return (
      <QueryErrorState
        error={answer.error}
        onRetry={() => void answer.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the requests" }}
      />
    );
  }
  if (isSearched) {
    return (
      <EmptyState
        reason="noMatch"
        title="No requests match"
        description="Try part of what they asked, or the wedding’s name. The other lists may have it."
        testID="requests-none-match"
      />
    );
  }
  return <EmptyState icon="inbox" title="No requests" {...noneIn(view)} testID="requests-none" />;
}

export interface RequestsQueueProps {
  readonly counts: StaffClientRequestCounts | undefined;
  /** One wedding's; left out for every one's, each line then saying whose it is. */
  readonly projectId?: string | undefined;
  readonly search?: string | undefined;
}

/**
 * The families' requests as a list to work through (TW-42, AReqTeam): which of them, then ruled rows; from 1280 the
 * open one stands beside them, and narrower each opens its own page.
 *
 *   <RequestsQueue counts={counts} projectId={wedding.id} />
 */
export function RequestsQueue({ counts, projectId, search = "" }: RequestsQueueProps) {
  const isSplit = useLayoutAt("xl");
  const link = usePageLink();
  const { userId, takesThemOn } = useTeamRequestPermissions();
  const [view, onView] = useState<StaffRequestView>("to_answer");
  const [chosenId, choose] = useState<string | null>(null);
  const showsWedding = projectId === undefined;
  const asked = {
    view,
    ...(projectId === undefined ? {} : { projectId }),
    ...(search === "" ? {} : { search }),
  };
  const answer = useTeamRequests(asked, { keepPreviousData: true });
  const requests = answer.isError ? [] : answer.items;
  // At a desk the first one stands beside the list until another is pressed.
  const chosen = isSplit ? (requests.find(({ id }) => id === chosenId) ?? requests[0]) : undefined;
  const list =
    requests.length > 0 ? (
      <List
        {...{ answer, requests, view, showsWedding, readerId: userId, chosenId: chosen?.id }}
        pressOf={({ id }) => (isSplit ? { onPress: () => choose(id) } : link(teamRequestHref(id)))}
      />
    ) : answer.isPending ? (
      <RequestsLoading />
    ) : null;
  const beside = chosen ? (
    <RequestBeside key={chosen.id} requestId={chosen.id} isOnItsWedding={!showsWedding} />
  ) : list ? null : (
    <NoList {...{ answer, view }} isSearched={search !== ""} />
  );
  // One frame whatever the list says, so that the chips over it stay where they are pressed.
  return (
    <KeepState>
      <Frame
        chips={<QueueChips {...{ counts, view, onView, takesThemOn }} wraps={isSplit} />}
        {...{ list, beside }}
      />
    </KeepState>
  );
}
