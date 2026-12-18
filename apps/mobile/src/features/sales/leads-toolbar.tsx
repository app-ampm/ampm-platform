import type { LeadView } from "@ampm/core";
import { FilterChip, Row, Stack } from "@ampm/ui";

import { LeadBulkAssignBar } from "./lead-bulk-assign-bar";
import { activeFilterCount } from "./lead-filters";
import { LeadsFilterRow } from "./leads-filter-row";
import type { PipelineState } from "./use-pipeline-state";

export interface LeadsToolbarProps {
  /** The loaded leads, for the Closed count. */
  readonly leads: readonly LeadView[];
  readonly state: PipelineState;
  /** The phone reads every lead in one list, so it has no Closed chip. */
  readonly isPhone: boolean;
  readonly onlyNew: boolean;
  readonly onToggleNew: () => void;
  /** Bulk assign is for the roles that edit leads (`crm.leads.update`). */
  readonly canAssign: boolean;
}

interface ChipsProps extends LeadsToolbarProps {
  readonly closedCount: number;
}

/** Select: pick leads for bulk assign; pressed again, it leaves the picking. */
function SelectChip({ state }: { readonly state: PipelineState }) {
  return (
    <FilterChip
      label="Select"
      selected={state.selecting}
      icon={state.selecting ? "check" : "list-checks"}
      onPress={state.selecting ? state.stopSelecting : state.startSelecting}
      testID="leads-select"
    />
  );
}

/** The chip row: New, Closed, Filters with its count, and Select for bulk assign. Checks, not colour. */
function ToolbarChips({
  state,
  isPhone,
  onlyNew,
  onToggleNew,
  canAssign,
  closedCount,
}: ChipsProps) {
  const filterCount = activeFilterCount(state.filters);
  return (
    <Row gap={2} wrap testID="leads-filters">
      <FilterChip
        label="New"
        selected={onlyNew}
        icon={onlyNew ? "check" : undefined}
        onPress={onToggleNew}
        testID="leads-new-filter"
      />
      {!isPhone && !onlyNew ? (
        <FilterChip
          label="Closed"
          count={closedCount}
          selected={state.showClosed}
          icon={state.showClosed ? "check" : undefined}
          onPress={state.toggleClosed}
          testID="leads-closed-filter"
        />
      ) : null}
      <FilterChip
        label="Filters"
        count={filterCount > 0 ? filterCount : undefined}
        selected={state.filtersOpen}
        icon="sliders"
        onPress={state.toggleFilters}
        testID="leads-filters-toggle"
      />
      {canAssign ? <SelectChip state={state} /> : null}
    </Row>
  );
}

/**
 * Above the leads (T2, TW-10, D-234): the chips, the filters when shown, and the bulk-assign bar while
 * leads are being picked.
 *
 *   <LeadsToolbar leads={items} state={state} isPhone={false} onlyNew={false} onToggleNew={toggle} canAssign />
 */
export function LeadsToolbar(props: LeadsToolbarProps) {
  const { state } = props;
  const closedCount = props.leads.filter((lead) => lead.status === "closed").length;
  return (
    <Stack gap={3}>
      <ToolbarChips {...props} closedCount={closedCount} />
      {state.filtersOpen ? (
        <LeadsFilterRow filters={state.filters} onChange={state.setFilters} />
      ) : null}
      {state.selecting ? (
        <LeadBulkAssignBar
          selected={state.selected}
          onDone={state.stopSelecting}
          onCancel={state.stopSelecting}
        />
      ) : null}
    </Stack>
  );
}
