import type { ReactNode } from "react";

import { useLeads, useStaffAccess, type CursorListResult } from "@ampm/api-client";
import type { LeadStatus, LeadView } from "@ampm/core";
import { Button, LoadMore, Screen, Stack, useLayoutAt, type PageLink } from "@ampm/ui";

import { TeamListHeader } from "@/components/team-list-header";
import { usePageLink } from "@/navigation/use-page-link";

import { LeadBulkAssignBar } from "./lead-bulk-assign-bar";
import { activeFilterCount, leadListFilters, OWNER_ANY } from "./lead-filters";
import { inOrderOfNeed, leadsToCallFirst, shownLeads } from "./lead-order";
import { useMyUserId } from "./lead-pickers";
import { leadToStartWith, pipelineSummary } from "./lead-signals";
import { countStages, useSetStage } from "./lead-stage";
import { LeadsBoard } from "./leads-board";
import { LEAD_CREATE, openLeadsTitle } from "./leads-header";
import { LeadsList, type LeadSelection } from "./leads-list";
import { LeadsPhonePage } from "./leads-phone-page";
import { LeadsStates, type EmptyReason } from "./leads-states";
import { LeadsTable } from "./leads-table";
import {
  BoardSwitch,
  LeadsFiltersButton,
  LeadsFilters,
  leadSearch,
  LeadsTools,
} from "./leads-tools";
import { NewLeadSheet } from "./new-lead-sheet";
import { usePipelineState, type PipelineState } from "./use-pipeline-state";

/** As many as the server gives at once: the order of need holds among the leads that are here. */
const AT_ONCE = 100;

interface StageLeads {
  /** The leads the filters leave, whatever their stage. */
  readonly every: CursorListResult<LeadView>;
  /** Those of them at the stage, or all of them without one. */
  readonly leads: CursorListResult<LeadView>;
}

/** The leads for the page. The server is asked for a stage only while it may hold leads that are not here yet. */
function useStageLeads(state: PipelineState, stage: LeadStatus | undefined): StageLeads {
  const narrowed = leadListFilters(state.filters, useMyUserId(), false, state.words);
  const filters = { ...narrowed, limit: AT_ONCE };
  const every = useLeads(filters);
  const isAllHere = !every.isPending && !every.isError && !every.hasMore;
  const ofStage = useLeads(
    { ...filters, status: stage },
    { enabled: stage !== undefined && !isAllHere },
  );
  if (!stage) return { every, leads: every };
  if (!isAllHere) return { every, leads: ofStage };
  return {
    every,
    leads: { ...every, items: every.items.filter(({ status }) => status === stage) },
  };
}

function emptyReason(
  { every }: StageLeads,
  state: PipelineState,
  stage: LeadStatus | undefined,
): EmptyReason {
  const { filters, words } = state;
  if (activeFilterCount(filters) > 0 || filters.owner !== OWNER_ANY || words !== "") {
    return "no_match";
  }
  if (stage) return "none_stage";
  return every.items.length > 0 ? "all_closed" : "none";
}

interface LeadsTopProps {
  readonly every: CursorListResult<LeadView>;
  readonly state: PipelineState;
  /** Whether something on the page asks to be pressed first: a lead to start with, or the bar that assigns. */
  readonly isQuiet: boolean;
}

/** The way to a new lead, for whoever may add one: gold, unless something else on the page is. */
function NewLeadButton({ state, isQuiet }: Omit<LeadsTopProps, "every">) {
  const isWide = useLayoutAt("md");
  if (!useStaffAccess().holds(LEAD_CREATE)) return null;
  const press = { onPress: () => state.setAdding(true), testID: "leads-new-lead" };
  if (!isWide) {
    return (
      <Button
        variant={isQuiet ? "night" : "primary"}
        size="sm"
        icon="plus"
        accessibilityLabel="New lead"
        {...press}
      />
    );
  }
  return (
    <Button variant={isQuiet ? "secondary" : "primary"} {...press}>
      New lead
    </Button>
  );
}

function LeadsTop({ every, state, isQuiet }: LeadsTopProps) {
  const isWide = useLayoutAt("md");
  return (
    <TeamListHeader
      title={openLeadsTitle(every, isWide)}
      subtitle={every.isPending ? undefined : pipelineSummary(every.items, Date.now())}
      search={leadSearch(state)}
      actions={
        <>
          {isWide ? <BoardSwitch state={state} /> : <LeadsFiltersButton state={state} isPhone />}
          <NewLeadButton state={state} isQuiet={isQuiet} />
        </>
      }
    />
  );
}

/** Whether the page shows a lead to start with on ivory: under the board, and first on a phone. */
function useHasFirst({ every, leads }: StageLeads, state: PipelineState, stage?: LeadStatus) {
  const isWide = useLayoutAt("md");
  if (state.selecting) return false;
  const now = Date.now();
  if (isWide) return state.view === "board" && leadToStartWith(leads.items, now) !== null;
  return !stage && leadsToCallFirst(every.items, now).length > 0;
}

interface LeadsShownProps {
  readonly state: PipelineState;
  readonly stage: LeadStatus | undefined;
  readonly onStage: (stage: LeadStatus | undefined) => void;
  readonly found: StageLeads;
  /** The leads to show of those found. */
  readonly shown: readonly LeadView[];
  readonly linkTo: (leadId: string) => PageLink;
}

/** The leads as the window and the person want them: a table or the board at a desk, a phone's page, or rows to pick. */
function LeadsShown({ state, found, shown, stage, ...rest }: LeadsShownProps) {
  const { every, leads } = found;
  const isWide = useLayoutAt("md");
  const now = Date.now();
  const selection: LeadSelection | undefined = state.selecting
    ? { selected: state.selected, onToggle: state.toggleSelected }
    : undefined;
  const { linkTo } = rest;
  if (isWide && state.view === "board" && !selection) {
    return (
      <LeadsBoard
        leads={shown}
        showClosed={state.showClosed || stage === "closed"}
        linkTo={linkTo}
      />
    );
  }
  const ordered = inOrderOfNeed(shown, now);
  if (isWide) return <LeadsTable leads={ordered} now={now} linkTo={linkTo} selection={selection} />;
  if (selection) return <LeadsList leads={ordered} linkTo={linkTo} selection={selection} />;
  return (
    <LeadsPhonePage
      {...rest}
      leads={shown}
      isPending={leads.isPending}
      every={shownLeads(every.items, undefined, false)}
      stages={countStages(every.items).filter(({ count }) => every.hasMore || count > 0)}
      hasMore={every.hasMore}
      stage={stage}
      now={now}
    />
  );
}

/** The leads of the page, or why there are none, and the way to more of them. */
function LeadsBody(props: Pick<LeadsShownProps, "state" | "stage" | "onStage" | "found">) {
  const { state, stage, found } = props;
  const { every, leads } = found;
  const link = usePageLink();
  const isWide = useLayoutAt("md");
  const shown = shownLeads(leads.items, stage, state.showClosed);
  return (
    <LeadsStates
      // A phone keeps its stages while the leads of one are on their way, or are none.
      leads={isWide ? leads : every}
      isBoard={isWide && state.view === "board"}
      isEmpty={(isWide ? shown : every.items).length === 0}
      emptyReason={emptyReason(found, state, stage)}
    >
      <LeadsShown
        {...props}
        shown={shown}
        linkTo={(id) => link({ pathname: "/leads/[id]", params: { id } })}
      />
      <LoadMore
        hasMore={leads.hasMore}
        loading={leads.isLoadingMore}
        failed={leads.loadMoreError}
        onLoadMore={leads.loadMore}
        fullWidth={!isWide}
        testID="leads-load-more"
      />
    </LeadsStates>
  );
}

export interface LeadsPageProps {
  readonly tabBar?: ReactNode;
  /** The one stage to show, from the address; every stage without it. */
  readonly stage: LeadStatus | undefined;
}

/**
 * The leads in the team's new look (D-358): whoever needs something first. At a desk one row of tools over a table, and
 * the board of stages a press away; on a phone the stages as chips, the few to call, and the rest.
 *
 *   <LeadsPage tabBar={<AppTabBar />} stage={parseStage(status)} />
 */
export function LeadsPage({ tabBar, stage }: LeadsPageProps) {
  const isWide = useLayoutAt("md");
  const state = usePipelineState("list");
  const setStage = useSetStage();
  const found = useStageLeads(state, stage);
  const { every } = found;
  const isAllHere = !every.isPending && !every.isError && !every.hasMore;
  const hasFirst = useHasFirst(found, state, stage);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<LeadsTop every={every} state={state} isQuiet={hasFirst || state.selecting} />}
    >
      <Stack gap={5}>
        {isWide ? (
          <LeadsTools
            state={state}
            counts={isAllHere ? countStages(every.items) : null}
            stage={stage}
            onStage={setStage}
          />
        ) : null}
        <LeadsFilters state={state} isPhone={!isWide} />
        {state.selecting ? (
          <LeadBulkAssignBar
            selected={state.selected}
            onDone={state.stopSelecting}
            onCancel={state.stopSelecting}
          />
        ) : null}
        <LeadsBody state={state} stage={stage} onStage={setStage} found={found} />
      </Stack>
      <NewLeadSheet open={state.adding} onClose={() => state.setAdding(false)} />
    </Screen>
  );
}
