import type { CursorListResult } from "@ampm/api-client";
import type { LeadView } from "@ampm/core";
import {
  EmptyState,
  LoadMore,
  QueryErrorState,
  Row,
  Skeleton,
  Stack,
  Text,
  type PageLink,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { LeadsBoard } from "./leads-board";
import { LeadsList, type LeadSelection } from "./leads-list";
import { LeadsPhone } from "./leads-phone";
import { isShownLead } from "./sales.format";
import type { PipelineView } from "./use-pipeline-state";

/** What the body shows: a phone's stages, or from 768 the board or the list. */
export type PipelineLayout = "phone" | PipelineView;

/** Why there may be nothing to show: none at New, no call due, none matching, or none at all. */
export type EmptyReason = "none_new" | "none_due" | "no_match" | "none";

/** Skeletons in the shape the leads will take: columns sharing the board, or rows. */
function LeadsLoading({ isBoard }: { readonly isBoard: boolean }) {
  if (isBoard) {
    return (
      <Row gap={3} align="start" className="overflow-hidden" testID="leads-loading">
        <Skeleton className="h-112 min-w-36 flex-1 rounded-2xl" />
        <Skeleton className="h-112 min-w-36 flex-1 rounded-2xl" />
        <Skeleton className="h-112 min-w-36 flex-1 rounded-2xl" />
        <Skeleton className="h-112 min-w-36 flex-1 rounded-2xl" />
      </Row>
    );
  }
  return (
    <Stack gap={3.5} testID="leads-loading">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-36 w-full rounded-xl" />
      <Skeleton className="h-36 w-full rounded-xl" />
    </Stack>
  );
}

const EMPTY: Record<EmptyReason, { title: string; description: string; testID: string }> = {
  none_new: {
    title: "No new leads",
    description: "Every lead has been picked up. Choose Everyone to see them all.",
    testID: "leads-none-new",
  },
  none_due: {
    title: "No call is due",
    description: "A lead shows here on the day its next call is planned for.",
    testID: "leads-none-due",
  },
  no_match: {
    title: "No leads match",
    description: "Change the search or the filters to see more.",
    testID: "leads-none-match",
  },
  none: {
    title: "No enquiries yet",
    description: "New enquiries from the website land here.",
    testID: "leads-none",
  },
};

export interface PipelineBodyProps {
  readonly leads: CursorListResult<LeadView>;
  /** The loaded leads of the view: all of them, or those with a call due. */
  readonly shownLeads: readonly LeadView[];
  readonly layout: PipelineLayout;
  readonly showClosed: boolean;
  readonly emptyReason: EmptyReason;
  readonly selection: LeadSelection | undefined;
  readonly linkTo: (leadId: string) => PageLink;
}

/** The leads as the layout asks: the board, a phone's stages, or the list, also while picking. */
function PipelineLeads({
  shownLeads: leads,
  layout,
  showClosed,
  selection,
  linkTo,
}: PipelineBodyProps) {
  if (layout === "board") {
    return <LeadsBoard leads={leads} showClosed={showClosed} linkTo={linkTo} />;
  }
  if (layout === "phone" && !selection) return <LeadsPhone leads={leads} linkTo={linkTo} />;
  const shown = layout === "phone" ? leads : leads.filter((lead) => isShownLead(lead, showClosed));
  if (shown.length === 0) {
    return (
      <Text variant="bodySmall" tone="muted" testID="leads-all-closed">
        Every loaded lead is closed. Open the filters to see closed ones too.
      </Text>
    );
  }
  return <LeadsList leads={shown} linkTo={linkTo} selection={selection} />;
}

/**
 * The leads (TW-10): skeletons while they load, the error, the reason it is empty, or
 * the board, the stages or the list with Load more.
 */
export function PipelineBody(props: PipelineBodyProps) {
  const { leads, layout } = props;
  const goToSignIn = useGoToSignIn();
  if (leads.isPending) return <LeadsLoading isBoard={layout === "board"} />;
  if (leads.isError) {
    return (
      <QueryErrorState
        error={leads.error}
        onRetry={leads.refetch}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to view leads",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (props.shownLeads.length === 0) return <EmptyState {...EMPTY[props.emptyReason]} />;
  return (
    <Stack gap={4}>
      <PipelineLeads {...props} />
      <LoadMore
        hasMore={leads.hasMore}
        loading={leads.isLoadingMore}
        failed={leads.loadMoreError}
        onLoadMore={leads.loadMore}
        testID="leads-load-more"
      />
    </Stack>
  );
}
