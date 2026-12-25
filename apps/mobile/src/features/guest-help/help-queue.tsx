import { useState } from "react";

import { useGuestHelp } from "@ampm/api-client";
import type { GuestHelpItem, GuestHelpView } from "@ampm/core";
import {
  Columns,
  EmptyState,
  LoadMore,
  QueryErrorState,
  Skeleton,
  Stack,
  useLayoutAt,
  type PressTarget,
} from "@ampm/ui";

import { Panel } from "@/components/panel";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { guestHelpItemHref, HELP_VIEWS, noneIn } from "./guest-help.format";
import { HelpBeside } from "./help-beside";
import { HelpRows } from "./help-rows";

export interface HelpQueueProps {
  readonly projectId: string;
  readonly view: GuestHelpView;
}

interface LoadedProps extends HelpQueueProps {
  readonly calls: ReturnType<typeof useGuestHelp>;
}

/** The list, and at a desk the chosen one beside it: the first until another is pressed. */
function Loaded({ projectId, view, calls }: LoadedProps) {
  const isSplit = useLayoutAt("lg");
  const link = usePageLink();
  const [chosenId, choose] = useState<string | null>(null);
  const chosen = isSplit
    ? (calls.items.find(({ id }) => id === chosenId) ?? calls.items[0])
    : undefined;
  const pressOf = ({ id }: GuestHelpItem): PressTarget =>
    isSplit ? { onPress: () => choose(id) } : link(guestHelpItemHref(projectId, id));
  const list = (
    <Panel
      title={HELP_VIEWS.find((option) => option.view === view)?.label ?? ""}
      testID="help-list"
    >
      <Stack gap={3}>
        <HelpRows items={calls.items} pressOf={pressOf} chosenId={chosen?.id} />
        <LoadMore
          hasMore={calls.hasMore}
          loading={calls.isLoadingMore}
          failed={calls.loadMoreError}
          onLoadMore={calls.loadMore}
          testID="help-load-more"
        />
      </Stack>
    </Panel>
  );
  if (!chosen) return list;
  return (
    <Columns ratios={[3, 2]} gap={4.5} align="start" testID="help-split">
      {list}
      <HelpBeside key={chosen.id} projectId={projectId} item={chosen} />
    </Columns>
  );
}

/**
 * The guests of one wedding who need help, to work through (Admin-GuestHelp): the open one beside the list at a desk,
 * and on a page of its own below that.
 *
 *   <HelpQueue key={projectId} projectId={projectId} view="open" />
 */
export function HelpQueue({ projectId, view }: HelpQueueProps) {
  const goToSignIn = useGoToSignIn();
  const calls = useGuestHelp(projectId, view, { keepPreviousData: true });
  if (calls.isPending) {
    return <Skeleton className="h-96 w-full rounded-3xl" testID="help-loading" />;
  }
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
  if (calls.items.length === 0) {
    return <EmptyState icon="inbox" title="Nobody here" {...noneIn(view)} testID="help-none" />;
  }
  return (
    <KeepState>
      <Loaded projectId={projectId} view={view} calls={calls} />
    </KeepState>
  );
}
