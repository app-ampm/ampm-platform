import { useState } from "react";

import { useTeamRequests, type CursorListResult } from "@ampm/api-client";
import type { StaffClientRequest, StaffRequestView } from "@ampm/core";
import {
  Columns,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Stack,
  useLayoutAt,
  type PressTarget,
} from "@ampm/ui";

import { useGapBesideTable } from "@/components/table-panel";
import { TableLoading } from "@/features/hotels-admin/table-card";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { QueueRows } from "./queue-rows";
import { QueueTable } from "./queue-table";
import { noneIn, teamRequestHref } from "./queue.format";
import { RequestBeside } from "./request-beside";
import { useTeamRequestPermissions } from "./use-team-request-permissions";

type Requests = CursorListResult<StaffClientRequest>;

interface ListProps {
  readonly requests: Requests;
  /** The one shown beside the list. */
  readonly chosen: StaffClientRequest | undefined;
  readonly pressOf: (request: StaffClientRequest) => PressTarget;
  readonly showsWedding: boolean;
  readonly onTaken: (requestId: string) => void;
}

function QueueList({ requests, chosen, ...list }: ListProps) {
  const isTable = useLayoutAt("md");
  const { userId, takesThemOn } = useTeamRequestPermissions();
  const shared = { ...list, requests: requests.items, readerId: userId };
  return (
    <Stack gap={isTable ? 4.5 : 2.5}>
      {isTable ? (
        <QueueTable {...shared} chosenId={chosen?.id} takesThemOn={takesThemOn} />
      ) : (
        <QueueRows {...shared} />
      )}
      <LoadMore
        hasMore={requests.hasMore}
        loading={requests.isLoadingMore}
        failed={requests.loadMoreError}
        onLoadMore={requests.loadMore}
        testID="requests-load-more"
      />
    </Stack>
  );
}

/** The list, and at a desk the chosen request beside it: the first one until another is pressed. */
function Loaded({ requests, showsWedding }: Pick<ListProps, "requests" | "showsWedding">) {
  const isSplit = useLayoutAt("lg");
  const link = usePageLink();
  const gap = useGapBesideTable();
  const [chosenId, choose] = useState<string | null>(null);
  const list = { requests, showsWedding, onTaken: choose };
  if (!isSplit) {
    const pressOf = ({ id }: StaffClientRequest) => link(teamRequestHref(id));
    return <QueueList {...list} chosen={undefined} pressOf={pressOf} />;
  }
  const chosen = requests.items.find(({ id }) => id === chosenId) ?? requests.items[0];
  return (
    <Columns ratios={[3, 2]} gap={gap} align="start" testID="requests-split">
      <QueueList {...list} chosen={chosen} pressOf={({ id }) => ({ onPress: () => choose(id) })} />
      {chosen ? (
        <RequestBeside key={chosen.id} requestId={chosen.id} isOnItsWedding={!showsWedding} />
      ) : null}
    </Columns>
  );
}

export interface RequestsQueueProps {
  readonly view: StaffRequestView;
  /** One wedding's; left out for every one's, each line then saying whose it is. */
  readonly projectId?: string | undefined;
  readonly search?: string | undefined;
}

/**
 * The families' requests as a list to work through (TW-42): a table with the open one beside it at a desk, a
 * table that opens each one's page on a tablet, cards on a phone.
 *
 *   <RequestsQueue view="to_answer" projectId={wedding.id} />
 */
export function RequestsQueue({ view, projectId, search = "" }: RequestsQueueProps) {
  const goToSignIn = useGoToSignIn();
  const asked = {
    view,
    ...(projectId === undefined ? {} : { projectId }),
    ...(search === "" ? {} : { search }),
  };
  const requests = useTeamRequests(asked, { keepPreviousData: true });
  if (requests.isPending) return <TableLoading testID="requests-loading" />;
  if (requests.isError) {
    return (
      <QueryErrorState
        error={requests.error}
        onRetry={() => void requests.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the requests" }}
      />
    );
  }
  if (requests.items.length === 0 && search !== "") {
    return (
      <EmptyState
        reason="noMatch"
        title="No requests match"
        description="Try part of what they asked, or the wedding’s name. The other lists may have it."
        testID="requests-none-match"
      />
    );
  }
  if (requests.items.length === 0) {
    return <EmptyState icon="inbox" title="No requests" {...noneIn(view)} testID="requests-none" />;
  }
  return (
    <KeepState>
      <Loaded requests={requests} showsWedding={projectId === undefined} />
    </KeepState>
  );
}
