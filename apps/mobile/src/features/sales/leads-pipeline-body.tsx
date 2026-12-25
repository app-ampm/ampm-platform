import type { CursorListResult } from "@ampm/api-client";
import type { LeadView } from "@ampm/core";
import { LoadMore, Stack, Text, type PageLink } from "@ampm/ui";

import { LeadsBoard } from "./leads-board";
import { LeadsList, type LeadSelection } from "./leads-list";
import { LeadsPhone } from "./leads-phone";
import { LeadsStates, type EmptyReason } from "./leads-states";
import { isShownLead } from "./sales.format";
import type { PipelineView } from "./use-pipeline-state";

/** What the body shows: a phone's stages, or from 768 the board or the list. */
export type PipelineLayout = "phone" | PipelineView;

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
  return (
    <LeadsStates
      leads={leads}
      isBoard={layout === "board"}
      isEmpty={props.shownLeads.length === 0}
      emptyReason={props.emptyReason}
    >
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
    </LeadsStates>
  );
}
