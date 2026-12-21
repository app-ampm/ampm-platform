import { View } from "react-native";

import { useStaffAccess } from "@ampm/api-client";
import { Button, Link, Row, ScrollRow, Stack } from "@ampm/ui";

import { LeadBulkAssignBar } from "./lead-bulk-assign-bar";
import { activeFilterCount } from "./lead-filters";
import { LeadsFilterRow } from "./leads-filter-row";
import { LeadsViewChips, type LeadsViewChipsProps } from "./leads-view-chips";
import { useCanUpdateLead } from "./use-can-update-lead";
import type { PipelineState } from "./use-pipeline-state";

/** The lead funnel report (`lead_source_conversion_funnel`, TW-83), which only Sales and SA hold. */
const FUNNEL_PERMISSION = "reports.lead_source_conversion_funnel.read";

export interface LeadsToolbarProps extends LeadsViewChipsProps {
  readonly state: PipelineState;
  /** A phone reads the leads stage by stage, so it has no board or list to choose. */
  readonly isPhone: boolean;
}

const filtersLabel = (count: number): string => (count === 0 ? "Filters" : `Filters, ${count} on`);

/** The filters and picking several, as round buttons beside the views: in sight at every width. */
function Tools({ state }: { readonly state: PipelineState }) {
  const filterCount = activeFilterCount(state.filters);
  const canAssign = useCanUpdateLead();
  return (
    <>
      <Button
        variant={state.filtersOpen || filterCount > 0 ? "paper" : "night"}
        size="sm"
        icon="sliders"
        accessibilityLabel={filtersLabel(filterCount)}
        aria-expanded={state.filtersOpen}
        onPress={state.toggleFilters}
        testID="leads-filters-toggle"
      />
      {canAssign ? (
        <Button
          variant={state.selecting ? "paper" : "night"}
          size="sm"
          icon="list-checks"
          accessibilityLabel={state.selecting ? "Stop picking leads" : "Pick several leads"}
          onPress={state.selecting ? state.stopSelecting : state.startSelecting}
          testID="leads-select"
        />
      ) : null}
    </>
  );
}

/** From 768, the board or the list. */
function ViewSwitch({ state }: { readonly state: PipelineState }) {
  const isBoard = state.view === "board";
  return (
    <Button
      variant="night"
      size="sm"
      icon={isBoard ? "menu" : "columns"}
      accessibilityLabel={isBoard ? "Show as a list" : "Show as a board"}
      onPress={() => state.setView(isBoard ? "list" : "board")}
      testID="leads-view"
    />
  );
}

/** How the leads turn into clients: the funnel report, for the roles that hold it. */
function FunnelLink() {
  if (!useStaffAccess().holds(FUNNEL_PERMISSION)) return null;
  return (
    <Link href="/leads/funnel" variant="nav" tone="accent" testID="leads-funnel-link">
      How leads turn into weddings
    </Link>
  );
}

/**
 * Over the leads (Admin-Leads, TW-10, D-234): the ways to look at them with their counts, the tools
 * (filters, picking several, board or list) and the way to the funnel report; then the filters while they
 * are open, and the assign bar while leads are being picked. A phone scrolls one row of views, with the
 * tools beside it.
 *
 *   <LeadsToolbar all={leads.items} view="everyone" onView={setView} state={state} isPhone={false} />
 */
export function LeadsToolbar({ state, isPhone, ...chips }: LeadsToolbarProps) {
  return (
    <Stack gap={3}>
      {isPhone ? (
        <Row gap={2}>
          <ScrollRow className="flex-1" accessibilityLabel="Which leads" testID="leads-filters">
            <LeadsViewChips {...chips} />
          </ScrollRow>
          <Tools state={state} />
        </Row>
      ) : (
        <Row gap={2} wrap testID="leads-filters">
          <LeadsViewChips {...chips} />
          <View className="flex-1" />
          <Row gap={2}>
            <Tools state={state} />
            <ViewSwitch state={state} />
          </Row>
          <FunnelLink />
        </Row>
      )}
      {state.filtersOpen ? (
        <LeadsFilterRow
          filters={state.filters}
          onChange={state.setFilters}
          showClosed={isPhone ? undefined : state.showClosed}
          onToggleClosed={state.toggleClosed}
        />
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
