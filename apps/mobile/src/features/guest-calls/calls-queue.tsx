import { useState } from "react";

import { useHomesToCall } from "@ampm/api-client";
import type { HomesToCallShow, HomeToCall } from "@ampm/core";
import {
  Columns,
  EmptyState,
  LoadMore,
  QueryErrorState,
  SegmentedControl,
  Skeleton,
  Stack,
  useLayoutAt,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useGoToSignIn } from "@/navigation/sign-in";

import { CallFigures } from "./call-figures";
import { CallRows } from "./call-rows";
import { CallSheet } from "./call-sheet";
import { CALLS_VIEWS, type CallsViewOption } from "./guest-calls.format";
import { HomeCall } from "./home-call";

type Calls = ReturnType<typeof useHomesToCall>;

interface ListProps {
  readonly calls: Calls;
  readonly view: CallsViewOption;
  readonly onView: (show: HomesToCallShow) => void;
  readonly onOpen: (home: HomeToCall) => void;
  readonly chosenId: string | undefined;
}

/** The homes of one of the three lists, and the way between them. */
function CallList({ calls, view, onView, onOpen, chosenId }: ListProps) {
  const counts = calls.first?.counts;
  return (
    <Panel
      title={view.title}
      trailing={
        <SegmentedControl
          accessibilityLabel="Which homes"
          size="sm"
          options={CALLS_VIEWS.map(({ value, label }) => ({
            value,
            label,
            badge: counts?.[value],
          }))}
          value={view.value}
          onChange={(value) => onView(value as HomesToCallShow)}
          testID="calls-show"
        />
      }
      testID="calls-list"
    >
      {calls.items.length === 0 ? (
        <EmptyState icon="phone" {...view.none} testID="calls-none" />
      ) : (
        <Stack gap={3}>
          <CallRows homes={calls.items} show={view.value} onOpen={onOpen} chosenId={chosenId} />
          <LoadMore
            hasMore={calls.hasMore}
            loading={calls.isLoadingMore}
            failed={calls.loadMoreError}
            onLoadMore={calls.loadMore}
            testID="calls-more"
          />
        </Stack>
      )}
    </Panel>
  );
}

interface LoadedProps extends Pick<ListProps, "calls" | "view" | "onView"> {
  readonly projectId: string;
}

/** The home beside the list, and the next one once its call is written down. */
function Beside({
  projectId,
  home: { household },
  onSaved,
}: {
  readonly projectId: string;
  readonly home: HomeToCall;
  readonly onSaved: () => void;
}) {
  return (
    <Panel title={household.name} testID="call-beside">
      <HomeCall
        key={household.id}
        projectId={projectId}
        householdId={household.id}
        saveLabel="Save and go to the next one"
        onSaved={onSaved}
      />
    </Panel>
  );
}

/** The list, and one home of it: beside it at a desk, the first until another is pressed; over it on a phone. */
function Loaded({ projectId, ...props }: LoadedProps) {
  const isSplit = useLayoutAt("lg");
  const [openedId, open] = useState<string | null>(null);
  const { items } = props.calls;
  const at = items.findIndex(({ household }) => household.id === openedId);
  const chosen = isSplit ? items[Math.max(at, 0)] : undefined;
  const list = (
    <CallList
      {...props}
      onOpen={({ household }) => open(household.id)}
      chosenId={chosen?.household.id}
    />
  );
  if (chosen) {
    const goOn = (): void => open(items[Math.max(at, 0) + 1]?.household.id ?? null);
    return (
      <Columns ratios={[3, 2]} gap={4.5} align="start" testID="calls-split">
        {list}
        <Beside projectId={projectId} home={chosen} onSaved={goOn} />
      </Columns>
    );
  }
  return (
    <>
      {list}
      <CallSheet
        projectId={projectId}
        home={items[at]?.household ?? null}
        onClose={() => open(null)}
      />
    </>
  );
}

/**
 * The homes of one wedding that somebody has to call, to work through (TW-53, Admin-Calls): why each is on the list, and
 * beside it the call itself; under both, how the homes answer.
 *
 *   <CallsQueue key={projectId} projectId={projectId} />
 */
export function CallsQueue({ projectId }: { readonly projectId: string }) {
  const goToSignIn = useGoToSignIn();
  const [show, setShow] = useState<HomesToCallShow>("now");
  const calls = useHomesToCall(projectId, show, { keepPreviousData: true });
  const view = CALLS_VIEWS.find(({ value }) => value === show) ?? CALLS_VIEWS[0];
  if (calls.isPending || !view) {
    return <Skeleton className="h-96 w-full rounded-3xl" testID="calls-loading" />;
  }
  if (calls.isError) {
    return (
      <QueryErrorState
        error={calls.error}
        onRetry={calls.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see whom to call" }}
      />
    );
  }
  return (
    <Stack gap={4.5}>
      <Loaded projectId={projectId} calls={calls} view={view} onView={setShow} />
      <CallFigures projectId={projectId} />
    </Stack>
  );
}
