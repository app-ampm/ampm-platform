import type { CursorListResult } from "@ampm/api-client";
import type { LeadView } from "@ampm/core";
import { EmptyState, LoadMore, QueryErrorState, Row, Skeleton, Stack, Text } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { LeadsBoard } from "./leads-board";
import { LeadsList, type LeadSelection } from "./leads-list";
import type { PipelineView } from "./pipeline-actions";
import { isShownLead } from "./sales.format";

/** What the body shows: the list on a phone, or from 768 the view picked in the header. */
export type PipelineLayout = "phone" | PipelineView;

/** Why a pipeline may be empty: nothing at New, nothing matching the filters, or nothing at all. */
export type EmptyReason = "none_new" | "no_match" | "none";

/** Skeletons in the shape the leads will take: columns sharing the board, or rows. */
function LeadsLoading({ isBoard }: { readonly isBoard: boolean }) {
  if (isBoard) {
    return (
      <Row gap={2.5} align="start" className="overflow-hidden" testID="leads-loading">
        <Skeleton className="h-72 min-w-36 flex-1" />
        <Skeleton className="h-56 min-w-36 flex-1" />
        <Skeleton className="h-64 min-w-36 flex-1" />
        <Skeleton className="h-56 min-w-36 flex-1" />
      </Row>
    );
  }
  return (
    <Stack gap={2} testID="leads-loading">
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </Stack>
  );
}

const EMPTY: Record<EmptyReason, { title: string; description: string; testID: string }> = {
  none_new: {
    title: "No new leads",
    description: "Every lead has been picked up. Turn off New to see the whole pipeline.",
    testID: "leads-none-new",
  },
  no_match: {
    title: "No leads match",
    description: "Change or clear the filters to see more of the pipeline.",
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
  readonly layout: PipelineLayout;
  readonly showClosed: boolean;
  readonly emptyReason: EmptyReason;
  readonly selection: LeadSelection | undefined;
  readonly onOpen: (leadId: string) => void;
}

/** The leads as the layout asks: the board, or the list (every lead on a phone, as before). */
function PipelineLeads({ leads, layout, showClosed, selection, onOpen }: PipelineBodyProps) {
  if (layout === "board") {
    return <LeadsBoard leads={leads.items} showClosed={showClosed} onOpen={onOpen} />;
  }
  const shown =
    layout === "phone" ? leads.items : leads.items.filter((lead) => isShownLead(lead, showClosed));
  if (shown.length === 0) {
    return (
      <Text variant="bodySmall" tone="muted" testID="leads-all-closed">
        Every loaded lead is closed. Turn on Closed to see them.
      </Text>
    );
  }
  return <LeadsList leads={shown} onOpen={onOpen} selection={selection} />;
}

/**
 * The pipeline's leads (T2, TW-10): skeletons while they load, the error, the reason it is empty, or
 * the board or list with Load more.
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
  if (leads.items.length === 0) return <EmptyState icon="inbox" {...EMPTY[props.emptyReason]} />;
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
