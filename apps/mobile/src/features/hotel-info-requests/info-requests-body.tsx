import { useState } from "react";

import type { CursorListResult } from "@ampm/api-client";
import type { HotelInfoRequestSummaryView } from "@ampm/core";
import {
  Columns,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Section,
  Skeleton,
  Stack,
  type PressTarget,
} from "@ampm/ui";

import { PageFigures } from "@/components/page-figures";
import { StaysInView } from "@/components/stays-in-view";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useWindowClass } from "@/navigation/use-window-class";

import { RequestFirstCard } from "./request-first-card";
import { RequestRows } from "./request-rows";
import { RequestSidePanel } from "./request-side-panel";
import { firstToDo, isToRead, requestFigures } from "./requests-list.format";

type Request = HotelInfoRequestSummaryView;
export type Requests = CursorListResult<Request>;

function RequestsLoading() {
  return (
    <Stack gap={3} testID="requests-loading">
      <Skeleton className="h-16 w-full rounded-md" />
      <Skeleton className="h-16 w-full rounded-md" />
      <Skeleton className="h-16 w-full rounded-md" />
    </Stack>
  );
}

interface ListProps extends Pick<LoadedProps, "requests" | "title" | "pressOf"> {
  /** The form shown beside the list, on a desktop. */
  readonly chosen?: Request | undefined;
}

/** The forms and their next-page footer. */
function RequestsList({ requests, title, chosen, pressOf }: ListProps) {
  return (
    <Section title={title} lead="The newest are on top.">
      <Stack gap={4}>
        <RequestRows requests={requests.items} chosen={chosen} pressOf={pressOf} />
        <LoadMore
          hasMore={requests.hasMore}
          loading={requests.isLoadingMore}
          failed={requests.loadMoreError}
          onLoadMore={requests.loadMore}
          testID="requests-load-more"
        />
      </Stack>
    </Section>
  );
}

interface LoadedProps {
  readonly requests: Requests;
  /** What the list holds: "Every form", "To read". */
  readonly title: string;
  readonly pressOf: (request: Request) => PressTarget;
  readonly canUpdate: boolean;
}

/**
 * The list, and on a desktop the chosen form beside it: for whoever may act on it the first that waits for the team,
 * else the newest, until another is pressed. Anywhere narrower the first to read stands over the list.
 */
function LoadedRequests({ requests, canUpdate, title, pressOf }: LoadedProps) {
  const { isDesktop } = useWindowClass();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const { items } = requests;
  const first = canUpdate ? firstToDo(items) : undefined;
  if (!isDesktop) {
    return (
      <Stack gap={9}>
        {first && isToRead(first) ? <RequestFirstCard request={first} /> : null}
        <RequestsList requests={requests} title={title} pressOf={pressOf} />
      </Stack>
    );
  }
  const chosen = items.find(({ id }) => id === chosenId) ?? first ?? items[0];
  return (
    <Columns ratios={[1.4, 1]} gap={12} testID="requests-split">
      <RequestsList
        requests={requests}
        title={title}
        chosen={chosen}
        pressOf={({ id }) => ({ onPress: () => setChosenId(id) })}
      />
      {chosen ? (
        <StaysInView>
          <RequestSidePanel key={chosen.id} request={chosen} canUpdate={canUpdate} />
        </StaysInView>
      ) : null}
    </Columns>
  );
}

export interface RequestsBodyProps extends LoadedProps {
  readonly isFiltered: boolean;
  readonly onClearFilters: () => void;
}

/** The page under its filters: the figures, the forms and the one that waits, or why there are none. */
export function RequestsBody({ isFiltered, onClearFilters, ...loaded }: RequestsBodyProps) {
  const { requests } = loaded;
  const goToSignIn = useGoToSignIn();
  if (requests.isPending) return <RequestsLoading />;
  if (requests.isError) {
    return (
      <QueryErrorState
        error={requests.error}
        onRetry={requests.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the hotel forms" }}
        notFound={{ title: "Your role can’t open the hotel forms", icon: "lock" }}
      />
    );
  }
  if (requests.items.length > 0) {
    // Counted from the rows, so only where the page has every one of them.
    const isWhole = !isFiltered && !requests.hasMore;
    return (
      <Stack gap={9}>
        {isWhole ? (
          <PageFigures figures={requestFigures(requests.items)} testID="requests-figures" />
        ) : null}
        <LoadedRequests {...loaded} />
      </Stack>
    );
  }
  if (isFiltered) {
    return (
      <EmptyState
        reason="noMatch"
        title="No forms match"
        action={{ label: "Show them all", onPress: onClearFilters }}
        testID="requests-empty-filtered"
      />
    );
  }
  return (
    <EmptyState
      title="No forms yet"
      description="Send one to a hotel, and it fills in its own details."
      testID="requests-empty"
    />
  );
}
