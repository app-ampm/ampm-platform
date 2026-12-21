import { ScrollView, View } from "react-native";

import { useStaffAccess } from "@ampm/api-client";
import { Button, FilterChip, Link, Row, Stack } from "@ampm/ui";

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

/** A phone's tools, at the end of the chips it scrolls through. */
function PhoneTools({ state }: { readonly state: PipelineState }) {
  const filterCount = activeFilterCount(state.filters);
  const canAssign = useCanUpdateLead();
  return (
    <>
      <FilterChip
        label="Filters"
        count={filterCount > 0 ? filterCount : undefined}
        selected={state.filtersOpen}
        icon="sliders"
        onPress={state.toggleFilters}
        testID="leads-filters-toggle"
      />
      {canAssign ? (
        <FilterChip
          label="Pick several"
          selected={state.selecting}
          icon="list-checks"
          onPress={state.selecting ? state.stopSelecting : state.startSelecting}
          testID="leads-select"
        />
      ) : null}
    </>
  );
}

/** A desk's tools as round buttons: the filters, picking several, and the board or the list. */
function DeskTools({ state }: { readonly state: PipelineState }) {
  const filterCount = activeFilterCount(state.filters);
  const canAssign = useCanUpdateLead();
  const isBoard = state.view === "board";
  return (
    <Row gap={2}>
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
      <Button
        variant="night"
        size="sm"
        icon={isBoard ? "menu" : "columns"}
        accessibilityLabel={isBoard ? "Show as a list" : "Show as a board"}
        onPress={() => state.setView(isBoard ? "list" : "board")}
        testID="leads-view"
      />
    </Row>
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
 * are open, and the assign bar while leads are being picked. A phone scrolls one row of chips.
 *
 *   <LeadsToolbar all={leads.items} view="everyone" onView={setView} state={state} isPhone={false} />
 */
export function LeadsToolbar({ state, isPhone, ...chips }: LeadsToolbarProps) {
  return (
    <Stack gap={3}>
      {isPhone ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="-mx-4.5 grow-0"
          contentContainerClassName="gap-2 px-4.5"
          testID="leads-filters"
        >
          <LeadsViewChips {...chips} />
          <PhoneTools state={state} />
        </ScrollView>
      ) : (
        <Row gap={2} wrap testID="leads-filters">
          <LeadsViewChips {...chips} />
          <View className="flex-1" />
          <DeskTools state={state} />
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
