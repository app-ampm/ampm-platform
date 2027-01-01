import { useState } from "react";

import { useGuestHelp, useGuestHelpCounts } from "@ampm/api-client";
import type { GuestHelpItem, GuestHelpView } from "@ampm/core";
import {
  EmptyState,
  FilterChip,
  LoadMore,
  QueryErrorState,
  Stack,
  Text,
  useLayoutAt,
  type PressTarget,
} from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { PageColumns } from "@/components/page-columns";
import { TableLoading } from "@/features/hotels-admin/table-card";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { guestHelpItemHref, HELP_VIEWS, noneIn } from "./guest-help.format";
import { HelpBeside } from "./help-beside";
import { HelpRows } from "./help-rows";

interface ChipsProps {
  readonly projectId: string;
  readonly view: GuestHelpView;
  readonly onView: (view: GuestHelpView) => void;
}

/** Which of them: all that wait, the reader's own, or those that are settled. */
function ViewChips({ projectId, view, onView }: ChipsProps) {
  const isPhone = !useLayoutAt("md");
  const counts = useGuestHelpCounts(projectId).data;
  return (
    <ListTools isRolling={isPhone} testID="help-views">
      {HELP_VIEWS.map((option) => (
        <FilterChip
          key={option.view}
          label={option.label}
          count={counts && option.count?.(counts)}
          selected={option.view === view}
          onPress={() => onView(option.view)}
          testID={`help-view-${option.view}`}
        />
      ))}
    </ListTools>
  );
}

type Calls = ReturnType<typeof useGuestHelp>;

interface ListProps {
  readonly calls: Calls;
  readonly view: GuestHelpView;
  readonly chosenId: string | undefined;
  readonly pressOf: (item: GuestHelpItem) => PressTarget;
}

/** Those of one view: the one that waits longest first, or the last settled. */
function HelpList({ calls, view, chosenId, pressOf }: ListProps) {
  if (calls.items.length === 0) {
    return <EmptyState icon="inbox" title="Nobody here" {...noneIn(view)} testID="help-none" />;
  }
  return (
    <Stack gap={3.5} testID="help-list">
      <HelpRows items={calls.items} pressOf={pressOf} chosenId={chosenId} />
      <LoadMore
        hasMore={calls.hasMore}
        loading={calls.isLoadingMore}
        failed={calls.loadMoreError}
        onLoadMore={calls.loadMore}
        testID="help-load-more"
      />
      {view !== "settled" && calls.items.length > 1 ? (
        <Text tone="muted" className="text-sm">
          The longest wait comes first.
        </Text>
      ) : null}
    </Stack>
  );
}

interface LoadedProps extends ChipsProps {
  readonly calls: Calls;
}

/** The list, and at a desk the chosen one beside it: the first until another is pressed. */
function Loaded({ calls, ...views }: LoadedProps) {
  const { projectId, view } = views;
  const isSplit = useLayoutAt("lg");
  const link = usePageLink();
  const [chosenId, choose] = useState<string | null>(null);
  const chosen = isSplit
    ? (calls.items.find(({ id }) => id === chosenId) ?? calls.items[0])
    : undefined;
  const pressOf = ({ id }: GuestHelpItem): PressTarget =>
    isSplit ? { onPress: () => choose(id) } : link(guestHelpItemHref(projectId, id));
  return (
    <PageColumns
      look="close"
      main={
        <Stack gap={4}>
          <ViewChips {...views} />
          <HelpList calls={calls} view={view} chosenId={chosen?.id} pressOf={pressOf} />
        </Stack>
      }
      side={
        chosen ? <HelpBeside key={chosen.id} projectId={projectId} item={chosen} isTitled /> : null
      }
      testID="help-split"
    />
  );
}

/**
 * The guests of one wedding who need help, to work through (AGuestHelp): the open one beside the list at a desk, and on
 * a page of its own below that.
 *
 *   <HelpQueue key={projectId} projectId={projectId} />
 */
export function HelpQueue({ projectId }: { readonly projectId: string }) {
  const goToSignIn = useGoToSignIn();
  const [view, setView] = useState<GuestHelpView>("open");
  const calls = useGuestHelp(projectId, view, { keepPreviousData: true });
  if (calls.isPending) return <TableLoading testID="help-loading" />;
  if (calls.isError) {
    return (
      <QueryErrorState
        error={calls.error}
        onRetry={calls.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see who needs help" }}
      />
    );
  }
  return (
    <KeepState>
      <Loaded projectId={projectId} view={view} onView={setView} calls={calls} />
    </KeepState>
  );
}
