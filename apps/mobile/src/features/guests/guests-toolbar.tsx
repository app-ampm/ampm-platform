import { useState } from "react";

import type { GuestCounts, GuestListItem, HouseholdOptions } from "@ampm/core";
import { Button, Row, ScrollRow, Stack } from "@ampm/ui";

import { GuestAskingSheet } from "./guest-asking-sheet";
import { GuestBulkBar } from "./guest-bulk-bar";
import { guestFilterCount } from "./guest-filters";
import { GuestSideChips } from "./guest-side-chips";
import { GuestsFilterRow } from "./guests-filter-row";
import { useGuestPermissions } from "./use-guest-permissions";
import type { GuestsState } from "./use-guests-state";

export interface GuestsToolbarProps {
  readonly state: GuestsState;
  readonly counts: GuestCounts | undefined;
  readonly options: HouseholdOptions | undefined;
  readonly shown: readonly GuestListItem[];
}

const filtersLabel = (count: number): string => (count === 0 ? "Filters" : `Filters, ${count} on`);

/** Until when the wedding shown asks its guests, and whom they ring. */
function AskingButton({ projectId }: { readonly projectId: string }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="night"
        size="sm"
        icon="settings"
        accessibilityLabel="How guests are asked"
        onPress={() => setOpen(true)}
        testID="guests-asking"
      />
      <GuestAskingSheet projectId={projectId} isOpen={isOpen} onClose={() => setOpen(false)} />
    </>
  );
}

/** The filters, how the wedding asks, and picking several, as round buttons beside the chips. */
function Tools({ state, options }: Pick<GuestsToolbarProps, "state" | "options">) {
  const { canSetAsking, replies } = useGuestPermissions();
  const filterCount = guestFilterCount(state.filters);
  const isPicking = state.picked !== null;
  // The functions guests are asked to are one wedding's, so guests of several are not picked together.
  const canPick = replies.canWrite && (options?.functions.length ?? 0) > 0;
  return (
    <Row gap={2}>
      <Button
        variant={state.areFiltersOpen || filterCount > 0 ? "paper" : "night"}
        size="sm"
        icon="sliders"
        accessibilityLabel={filtersLabel(filterCount)}
        aria-expanded={state.areFiltersOpen}
        onPress={state.toggleFilters}
        testID="guests-filters-toggle"
      />
      {canSetAsking && state.projectId ? <AskingButton projectId={state.projectId} /> : null}
      {canPick ? (
        <Button
          variant={isPicking ? "paper" : "night"}
          size="sm"
          icon="list-checks"
          accessibilityLabel={isPicking ? "Stop picking guests" : "Pick several guests"}
          onPress={isPicking ? state.stopPicking : state.startPicking}
          testID="guests-pick"
        />
      ) : null}
    </Row>
  );
}

/**
 * Over the guests (Admin-Guests, TW-50): the sides with their counts, and beside them (under them on a phone) the
 * filters, how the wedding asks and picking several. Then the filters while they are open, and what can be done to those picked.
 *
 *   <GuestsToolbar state={state} counts={counts} options={options} shown={guests.items} />
 */
export function GuestsToolbar({ state, counts, options, shown }: GuestsToolbarProps) {
  return (
    <Stack gap={3}>
      <Stack gap={3} className="md:flex-row md:items-center md:gap-2">
        <ScrollRow
          className="md:flex-1"
          contentClassName="gap-2"
          accessibilityLabel="Whose guests"
          testID="guests-sides"
        >
          <GuestSideChips counts={counts} side={state.side} onSide={state.setSide} />
        </ScrollRow>
        <Tools state={state} options={options} />
      </Stack>
      {state.areFiltersOpen ? <GuestsFilterRow state={state} options={options} /> : null}
      {state.picked && state.projectId ? (
        <GuestBulkBar
          state={state}
          projectId={state.projectId}
          functions={options?.functions ?? []}
          counts={counts}
          shown={shown}
        />
      ) : null}
    </Stack>
  );
}
