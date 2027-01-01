import type { ReactNode } from "react";

import { useLeads, type CursorListResult } from "@ampm/api-client";
import type { LeadView } from "@ampm/core";
import { Screen, Stack, useLayoutAt } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import {
  activeFilterCount,
  leadListFilters,
  OWNER_ANY,
  ownerOfView,
  viewOf,
  type LeadsView,
} from "./lead-filters";
import { useMyUserId } from "./lead-pickers";
import { isCallDue } from "./lead-signals";
import { useSetOnlyNew } from "./leads-filter";
import { LeadsHeader } from "./leads-header";
import type { LeadSelection } from "./leads-list";
import { PipelineBody, type PipelineLayout } from "./leads-pipeline-body";
import type { EmptyReason } from "./leads-states";
import { LeadsToolbar } from "./leads-toolbar";
import { NewLeadSheet } from "./new-lead-sheet";
import { usePipelineState, type PipelineState } from "./use-pipeline-state";

export interface LeadsListScreenProps {
  readonly tabBar?: ReactNode;
  /** Only the leads still at New (`/leads?status=new`, D-233). */
  readonly onlyNew?: boolean | undefined;
}

function emptyReason(onlyNew: boolean, state: PipelineState): EmptyReason {
  const isNarrowed =
    activeFilterCount(state.filters) > 0 || state.words !== "" || state.filters.owner !== OWNER_ANY;
  if (isNarrowed) return "no_match";
  if (state.onlyDue) return "none_due";
  return onlyNew ? "none_new" : "none";
}

const selectionOf = (state: PipelineState): LeadSelection | undefined =>
  state.selecting ? { selected: state.selected, onToggle: state.toggleSelected } : undefined;

/** What the body shows: a phone's stages; the list while leads are being picked; else the view chosen. */
function shownLayout(isWide: boolean, state: PipelineState): PipelineLayout {
  if (!isWide) return "phone";
  return state.selecting ? "list" : state.view;
}

/**
 * The leads of the view, and every lead whatever the view (what the title, the chips' counts and "Needs a
 * call" are worked out from). They are one request until a chip or an owner narrows the list.
 */
function usePipelineLeads(state: PipelineState, onlyNew: boolean) {
  const myUserId = useMyUserId();
  const everyone = { ...state.filters, owner: OWNER_ANY };
  const all = useLeads(leadListFilters(everyone, myUserId, false, state.words));
  const leads = useLeads(leadListFilters(state.filters, myUserId, onlyNew, state.words));
  return { all, leads };
}

/** Picks a view: New lives in the address (Back and a refresh keep it), the rest in the screen. */
function useChooseView(state: PipelineState, onlyNew: boolean): (view: LeadsView) => void {
  const setOnlyNew = useSetOnlyNew();
  return (view) => {
    if ((view === "new") !== onlyNew) setOnlyNew(view === "new");
    state.setOnlyDue(view === "call");
    state.setFilters({ ...state.filters, owner: ownerOfView(view) });
  };
}

function shownOf(leads: CursorListResult<LeadView>, state: PipelineState): readonly LeadView[] {
  if (!state.onlyDue) return leads.items;
  const now = Date.now();
  return leads.items.filter((lead) => isCallDue(lead, now));
}

/**
 * The leads (Admin-Leads, Team-Leads, TW-10), newest first: how many are open and who needs a call, the
 * search and New lead; chips for everyone's, the new ones, yours, those that need a call and those with
 * no owner; then a board of stages or a list at a desk, and a stage at a time on a phone. The filters
 * (owner, source, destination, wedding dates, closed) and picking several to assign sit behind buttons
 * (D-234). The state lives here, above every width, so a window crossing 768 or 1024 keeps it.
 *
 *   <LeadsListScreen tabBar={<AppTabBar />} />
 */
export function LeadsListScreen({ tabBar, onlyNew = false }: LeadsListScreenProps) {
  const link = usePageLink();
  const isWide = useLayoutAt("md");
  const state = usePipelineState();
  const { all, leads } = usePipelineLeads(state, onlyNew);
  const chooseView = useChooseView(state, onlyNew);
  const layout = shownLayout(isWide, state);
  const header = (
    <LeadsHeader
      leads={all}
      onSearch={state.setWords}
      onNewLead={() => state.setAdding(true)}
      isBoard={layout === "board"}
    />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      <Stack gap={4.5}>
        <LeadsToolbar
          all={all.isPending || all.isError || all.hasMore ? null : all.items}
          view={viewOf(state.filters.owner, onlyNew, state.onlyDue)}
          onView={chooseView}
          state={state}
          isPhone={!isWide}
        />
        <PipelineBody
          leads={leads}
          shownLeads={shownOf(leads, state)}
          layout={layout}
          showClosed={state.showClosed}
          emptyReason={emptyReason(onlyNew, state)}
          selection={selectionOf(state)}
          linkTo={(id) => link({ pathname: "/leads/[id]", params: { id } })}
        />
      </Stack>
      <NewLeadSheet open={state.adding} onClose={() => state.setAdding(false)} />
    </Screen>
  );
}
