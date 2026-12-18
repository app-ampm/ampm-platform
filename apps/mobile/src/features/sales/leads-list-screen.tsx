import type { ReactNode } from "react";
import { useRouter } from "expo-router";

import { useLeads, useStaffAccess, type CursorListResult } from "@ampm/api-client";
import type { LeadView } from "@ampm/core";
import { Screen, ScreenHeader, Stack, useLayoutAt } from "@ampm/ui";

import { activeFilterCount, leadListFilters } from "./lead-filters";
import { useMyUserId } from "./lead-pickers";
import { useSetOnlyNew } from "./leads-filter";
import type { LeadSelection } from "./leads-list";
import { PipelineBody, type EmptyReason } from "./leads-pipeline-body";
import { LeadsToolbar } from "./leads-toolbar";
import { NewLeadSheet } from "./new-lead-sheet";
import { PipelineActions, type PipelineView } from "./pipeline-actions";
import { isOpenLead } from "./sales.format";
import { useCanUpdateLead } from "./use-can-update-lead";
import { usePipelineState, type PipelineState } from "./use-pipeline-state";

/** The lead-funnel report key (§5.16): Sales and the Super Admin only, so the Funnel link is theirs. */
const FUNNEL_PERMISSION = "reports.lead_source_conversion_funnel.read";
/** A manual New lead is for the roles that create leads (Sales and the Super Admin). */
const CREATE_PERMISSION = "crm.leads.create";

export interface LeadsListScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
  /** The `status=new` search param: only the leads still at New, as a list (the dashboard's card). */
  readonly onlyNew?: boolean;
}

/** "Leads and clients · 24 open", with a "+" while more pages wait beyond the loaded ones. */
function pipelineEyebrow(leads: CursorListResult<LeadView>): string {
  if (leads.isPending) return "Leads and clients";
  const open = leads.items.filter((lead) => isOpenLead(lead.status)).length;
  return `Leads and clients · ${open}${leads.hasMore ? "+" : ""} open`;
}

function emptyReason(onlyNew: boolean, state: PipelineState): EmptyReason {
  if (activeFilterCount(state.filters) > 0) return "no_match";
  return onlyNew ? "none_new" : "none";
}

/** The view the body shows: the list on a phone, while New is on, or while leads are being picked. */
function shownLayout(canSwitch: boolean, onlyNew: boolean, state: PipelineState) {
  if (!canSwitch) return "phone" as const;
  return onlyNew || state.selecting ? ("list" as const) : state.view;
}

function selectionOf(state: PipelineState): LeadSelection | undefined {
  return state.selecting ? { selected: state.selected, onToggle: state.toggleSelected } : undefined;
}

interface HeaderProps {
  readonly leads: CursorListResult<LeadView>;
  readonly view: PipelineView | null;
  readonly onView: (view: PipelineView) => void;
  readonly onNewLead: () => void;
}

function PipelineHeader({ leads, view, onView, onNewLead }: HeaderProps) {
  const access = useStaffAccess();
  return (
    <ScreenHeader
      eyebrow={pipelineEyebrow(leads)}
      title="Pipeline"
      actions={
        <PipelineActions
          view={view}
          onView={onView}
          canRunFunnel={access.holds(FUNNEL_PERMISSION)}
          onNewLead={access.holds(CREATE_PERMISSION) ? onNewLead : undefined}
        />
      }
    />
  );
}

/**
 * The Sales pipeline (T2, TW-10): incoming enquiries (the first page, newest first). From 768 the header
 * switches between the board of stages and the list, and a chip brings back the closed leads; a phone
 * reads the list. The chips, the filters (owner, source, destination, wedding dates) and Select for bulk
 * assign sit above the leads; New lead is the header's gold action for the roles that create leads
 * (D-234). The state lives here, above every width, so a window crossing 768 or 1024 keeps it.
 *
 *   <LeadsListScreen tabBar={<AppTabBar />} />
 */
export function LeadsListScreen({ tabBar, onlyNew = false }: LeadsListScreenProps) {
  const router = useRouter();
  const setOnlyNew = useSetOnlyNew();
  const canSwitch = useLayoutAt("md");
  const state = usePipelineState(canSwitch);
  const leads = useLeads(leadListFilters(state.filters, useMyUserId(), onlyNew));
  const canAssign = useCanUpdateLead();
  const openLead = (id: string): void => router.push({ pathname: "/leads/[id]", params: { id } });
  const header = (
    <PipelineHeader
      leads={leads}
      view={canSwitch && !onlyNew && !state.selecting ? state.view : null}
      onView={state.setView}
      onNewLead={() => state.setAdding(true)}
    />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      <Stack gap={4}>
        <LeadsToolbar
          leads={leads.items}
          state={state}
          isPhone={!canSwitch}
          onlyNew={onlyNew}
          onToggleNew={() => setOnlyNew(!onlyNew)}
          canAssign={canAssign}
        />
        <PipelineBody
          leads={leads}
          layout={shownLayout(canSwitch, onlyNew, state)}
          showClosed={state.showClosed}
          emptyReason={emptyReason(onlyNew, state)}
          selection={selectionOf(state)}
          onOpen={openLead}
        />
      </Stack>
      <NewLeadSheet open={state.adding} onClose={() => state.setAdding(false)} />
    </Screen>
  );
}
