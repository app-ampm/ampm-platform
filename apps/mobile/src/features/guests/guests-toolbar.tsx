import { useState } from "react";

import type { GuestCounts, GuestListItem, HouseholdOptions } from "@ampm/core";
import { Button, FilterChip, Row, Stack, useLayoutAt } from "@ampm/ui";

import { FiltersButton } from "@/components/filters-button";
import { ListTools } from "@/components/list-tools";
import { SearchField } from "@/components/search-field";

import { GuestAskingSheet } from "./guest-asking-sheet";
import { GuestBulkBar } from "./guest-bulk-bar";
import { ANY, guestFilterCount, NO_ANSWER_YET } from "./guest-filters";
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

/** The rest of the filters, how the wedding asks, and picking several, at the end of the chips. */
function Tools({ state, options }: Pick<GuestsToolbarProps, "state" | "options">) {
  const { canSetAsking, replies } = useGuestPermissions();
  const isPhone = !useLayoutAt("md");
  const isPicking = state.picked !== null;
  // The functions guests are asked to are one wedding's, so guests of several are not picked together.
  const canPick = replies.canWrite && (options?.functions.length ?? 0) > 0;
  // The chip says itself that it is on.
  const isQuietOn = state.filters.attendance === NO_ANSWER_YET;
  return (
    <>
      <FiltersButton
        count={guestFilterCount(state.filters) - (isQuietOn ? 1 : 0)}
        isPhone={isPhone}
        isOpen={state.areFiltersOpen}
        onPress={state.toggleFilters}
        testID="guests-filters-toggle"
      />
      {canSetAsking && state.projectId ? <AskingButton projectId={state.projectId} /> : null}
      {canPick ? (
        <Button
          variant={isPicking ? "ink" : "night"}
          size="sm"
          icon="list-checks"
          accessibilityLabel={isPicking ? "Stop picking guests" : "Pick several guests"}
          onPress={isPicking ? state.stopPicking : state.startPicking}
          testID="guests-pick"
        />
      ) : null}
    </>
  );
}

/** Those a function still waits for, whichever side they are on. */
function QuietChip({ state }: Pick<GuestsToolbarProps, "state">) {
  const { replies } = useGuestPermissions();
  if (!replies.canRead) return null;
  const isOn = state.filters.attendance === NO_ANSWER_YET;
  return (
    <FilterChip
      label="Not replied"
      kind="filter"
      selected={isOn}
      onPress={() => state.setFilters({ ...state.filters, attendance: isOn ? ANY : NO_ANSWER_YET })}
      testID="guests-not-replied"
    />
  );
}

/**
 * Over the guests (AGuests, TW-50): the search with the other filters, how the wedding asks and picking several beside
 * it (at the end of the chips on a phone), then the sides with their counts and who has not replied. Then the filters while they are open, and what can be done
 * to those picked.
 *
 *   <GuestsToolbar state={state} counts={counts} options={options} shown={guests.items} />
 */
export function GuestsToolbar({ state, counts, options, shown }: GuestsToolbarProps) {
  const isPhone = !useLayoutAt("md");
  const tools = <Tools state={state} options={options} />;
  return (
    <Stack gap={4}>
      <Row gap={2.5}>
        <SearchField
          label="Find a guest"
          hint="Name or mobile"
          initialWords={state.search}
          onSearch={state.setSearch}
          className="flex-1"
          testID="guests-search"
        />
        {isPhone ? null : tools}
      </Row>
      <ListTools isRolling={isPhone} trailing={isPhone ? tools : undefined} testID="guests-sides">
        <GuestSideChips counts={counts} side={state.side} onSide={state.setSide} />
        <QuietChip state={state} />
      </ListTools>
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
