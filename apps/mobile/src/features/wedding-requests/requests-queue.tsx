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

interface LoadedProps extends Pick<QueueRowsProps, "view" | "showsWedding"> {
  readonly requests: Requests;
  readonly chips: ReactNode;
}

/** The list, and at a desk the chosen request beside it: the first one until another is pressed. */
function Loaded({ requests, chips, view, showsWedding }: LoadedProps) {
  const isSplit = useLayoutAt("xl");
  const link = usePageLink();
  const { userId } = useTeamRequestPermissions();
  const [chosenId, choose] = useState<string | null>(null);
  const chosen = isSplit
    ? (requests.items.find(({ id }) => id === chosenId) ?? requests.items[0])
    : undefined;
  const list = (
    <Stack gap={4.5}>
      <QueueRows
        requests={requests.items}
        pressOf={({ id }) => (isSplit ? { onPress: () => choose(id) } : link(teamRequestHref(id)))}
        chosenId={chosen?.id}
        readerId={userId}
        {...{ view, showsWedding }}
      />
      <LoadMore
        hasMore={requests.hasMore}
        loading={requests.isLoadingMore}
        failed={requests.loadMoreError}
        onLoadMore={requests.loadMore}
        testID="requests-load-more"
      />
    </Stack>
  );
  const beside = chosen ? (
    <RequestBeside key={chosen.id} requestId={chosen.id} isOnItsWedding={!showsWedding} />
  ) : null;
  return <Frame {...{ chips, list, beside }} />;
}

/** Why the list is empty: nothing matches what is searched for, or it holds none. */
function NoRequests({ view, isSearched }: Pick<QueueRowsProps, "view"> & { isSearched: boolean }) {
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
  const goToSignIn = useGoToSignIn();
  const isSplit = useLayoutAt("xl");
  const { takesThemOn } = useTeamRequestPermissions();
  const [view, onView] = useState<StaffRequestView>("to_answer");
  const asked = {
    view,
    ...(projectId === undefined ? {} : { projectId }),
    ...(search === "" ? {} : { search }),
  };
  const requests = useTeamRequests(asked, { keepPreviousData: true });
  const chips = <QueueChips {...{ counts, view, onView, takesThemOn }} wraps={isSplit} />;
  if (requests.isPending) return <Frame chips={chips} list={<RequestsLoading />} />;
  if (requests.isError) {
    const failed = (
      <QueryErrorState
        error={requests.error}
        onRetry={() => void requests.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the requests" }}
      />
    );
    return <Frame chips={chips} list={null} beside={failed} />;
  }
  if (requests.items.length === 0) {
    const none = <NoRequests view={view} isSearched={search !== ""} />;
    return <Frame chips={chips} list={null} beside={none} />;
  }
  return (
    <KeepState>
      <Loaded showsWedding={projectId === undefined} {...{ requests, chips, view }} />
    </KeepState>
  );
}
