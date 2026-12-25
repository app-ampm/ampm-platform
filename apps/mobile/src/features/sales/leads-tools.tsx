import type { LeadStatus } from "@ampm/core";
import { Button, DateRangeField, FilterChip, Row, Select } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import type { ListSearch } from "@/components/team-list-header";

import { ANY, OWNER_ANY, OWNER_ME, OWNER_UNASSIGNED, NO_LEAD_FILTERS } from "./lead-filters";
import { useDestinationOptions, useOwnerOptions, useSourceOptions } from "./lead-pickers";
import type { StageCount } from "./lead-stage";
import { PIPELINE_STATUSES, statusLabel } from "./sales.format";
import { useCanUpdateLead } from "./use-can-update-lead";
import type { PipelineState } from "./use-pipeline-state";

const ANY_DATES = [{ key: "all", label: "Any" }] as const;
const EVERY_STAGE = "all";

const leadCount = (count: number): string => (count === 1 ? "1 lead" : `${count} leads`);

/** The search over the leads, for a phone's header and a desk's row. */
export const leadSearch = (state: PipelineState): ListSearch => ({
  label: "Search leads",
  words: state.words,
  onSearch: state.setWords,
  testID: "leads-search",
});

interface StateProps {
  readonly state: PipelineState;
}

export interface StagePickerProps {
  /** How many are at each stage; null while more wait unloaded, when a count would be wrong. */
  readonly counts: readonly StageCount[] | null;
  readonly stage: LeadStatus | undefined;
  readonly onStage: (stage: LeadStatus | undefined) => void;
}

function StagePicker({ counts, stage, onStage }: StagePickerProps) {
  const countOf = (status: LeadStatus): string | undefined => {
    const found = counts?.find((entry) => entry.status === status);
    return found && leadCount(found.count);
  };
  return (
    <Select<LeadStatus | typeof EVERY_STAGE>
      look="pill"
      label="Stage"
      value={stage ?? EVERY_STAGE}
      isOn={stage !== undefined}
      options={[
        { value: EVERY_STAGE, label: "All" },
        ...PIPELINE_STATUSES.map((status) => ({
          value: status,
          label: statusLabel(status),
          description: countOf(status),
        })),
      ]}
      onChange={(next) => onStage(next === EVERY_STAGE ? undefined : next)}
      testID="leads-stage"
    />
  );
}

/** Whose leads: everyone's, your own, those nobody has taken, or one colleague's. */
function OwnerPicker({ state: { filters, setFilters } }: StateProps) {
  const owners = useOwnerOptions();
  return (
    <Select
      look="pill"
      label="With"
      value={filters.owner}
      isOn={filters.owner !== OWNER_ANY}
      options={[
        { value: OWNER_ANY, label: "Everyone" },
        { value: OWNER_ME, label: "Me" },
        { value: OWNER_UNASSIGNED, label: "No one yet" },
        ...owners,
      ]}
      onChange={(owner) => setFilters({ ...filters, owner })}
      searchable
      sheetTitle="Who looks after them"
      testID="leads-filter-owner"
    />
  );
}

function SourcePicker({ state: { filters, setFilters } }: StateProps) {
  const sources = useSourceOptions();
  return (
    <Select
      look="pill"
      label="Source"
      value={filters.source}
      isOn={filters.source !== ANY}
      options={[{ value: ANY, label: "All" }, ...sources]}
      onChange={(source) => setFilters({ ...filters, source })}
      testID="leads-filter-source"
    />
  );
}

function PlacePicker({ state: { filters, setFilters } }: StateProps) {
  const destinations = useDestinationOptions();
  return (
    <Select
      look="pill"
      label="Place"
      value={filters.destination}
      isOn={filters.destination !== ANY}
      options={[{ value: ANY, label: "All" }, ...destinations]}
      onChange={(destination) => setFilters({ ...filters, destination })}
      searchable
      testID="leads-filter-destination"
    />
  );
}

function WeddingPicker({ state: { filters, setFilters } }: StateProps) {
  return (
    <DateRangeField
      look="pill"
      label="Wedding"
      value={filters.wedding}
      onChange={(wedding) => setFilters({ ...filters, wedding })}
      presets={ANY_DATES}
      sheetTitle="Wedding dates"
      testID="leads-filter-wedding"
    />
  );
}

/** How many of the choices behind the Filters button are on: those the row does not show by themselves. */
function hiddenCount({ filters, showClosed }: PipelineState, isPhone: boolean): number {
  return [
    isPhone && filters.owner !== OWNER_ANY,
    !isPhone && showClosed,
    filters.source !== ANY,
    filters.destination !== ANY,
    Boolean(filters.wedding.from ?? filters.wedding.to),
  ].filter(Boolean).length;
}

/** Opens the rest of what narrows the list; it says how many of them are on. */
export function FiltersButton({ state, isPhone }: StateProps & { readonly isPhone: boolean }) {
  const count = hiddenCount(state, isPhone);
  const label = count === 0 ? "Filters" : `Filters, ${count} on`;
  return (
    <Button
      variant={count > 0 ? "ink" : "night"}
      size={isPhone ? "sm" : "md"}
      icon="sliders"
      accessibilityLabel={label}
      aria-expanded={state.filtersOpen}
      onPress={state.toggleFilters}
      testID="leads-filters-toggle"
    >
      {isPhone ? undefined : label}
    </Button>
  );
}

/** Picking several leads at once, for whoever may give them to a colleague. */
function PickSeveral({ state, isPhone }: StateProps & { readonly isPhone: boolean }) {
  if (!useCanUpdateLead()) return null;
  const { selecting } = state;
  return (
    <Button
      variant={selecting ? "ink" : "night"}
      icon="list-checks"
      accessibilityLabel={selecting ? "Stop picking leads" : "Pick several leads"}
      onPress={selecting ? state.stopSelecting : state.startSelecting}
      testID="leads-select"
    >
      {isPhone ? (selecting ? "Stop picking" : "Pick several") : undefined}
    </Button>
  );
}

/** The choices behind the Filters button, on a line of their own while they are open. */
export function LeadsFilters({ state, isPhone }: StateProps & { readonly isPhone: boolean }) {
  if (!state.filtersOpen) return null;
  const clear = (): void => {
    state.setFilters(
      isPhone ? NO_LEAD_FILTERS : { ...NO_LEAD_FILTERS, owner: state.filters.owner },
    );
    if (state.showClosed) state.toggleClosed();
  };
  return (
    <Row gap={2.5} wrap testID="leads-filter-row">
      {isPhone ? <OwnerPicker state={state} /> : null}
      <SourcePicker state={state} />
      <PlacePicker state={state} />
      <WeddingPicker state={state} />
      {isPhone ? (
        <PickSeveral state={state} isPhone />
      ) : (
        <FilterChip
          kind="filter"
          label="Closed ones too"
          selected={state.showClosed}
          onPress={state.toggleClosed}
          testID="leads-closed-filter"
        />
      )}
      {hiddenCount(state, isPhone) > 0 ? (
        <Button variant="ghost" size="sm" icon="x" onPress={clear} testID="leads-filter-clear">
          Clear filters
        </Button>
      ) : null}
    </Row>
  );
}

/** The table, or the board of stages. */
function BoardSwitch({ state }: StateProps) {
  const isBoard = state.view === "board";
  return (
    <Button
      variant="secondary"
      icon={isBoard ? "menu" : "columns"}
      onPress={() => state.setView(isBoard ? "list" : "board")}
      testID="leads-view"
    >
      {isBoard ? "Show as a list" : "Show as a board"}
    </Button>
  );
}

/**
 * The row over the leads at a desk, in the team's new look: the search, the stage, who looks after them and the rest of
 * the filters; at the end picking several, and the board.
 *
 *   <LeadsTools state={state} counts={counts} stage={stage} onStage={setStage} />
 */
export function LeadsTools({ state, ...picker }: StateProps & StagePickerProps) {
  return (
    <ListTools
      search={leadSearch(state)}
      trailing={
        <>
          <PickSeveral state={state} isPhone={false} />
          <BoardSwitch state={state} />
        </>
      }
      testID="leads-tools"
    >
      <StagePicker {...picker} />
      <OwnerPicker state={state} />
      <FiltersButton state={state} isPhone={false} />
    </ListTools>
  );
}
