import { useMe } from "@ampm/api-client";
import type { GuestCounts } from "@ampm/core";
import { Button, ScreenHeader, Stack } from "@ampm/ui";

import { SearchField } from "@/components/search-field";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { GuestWeddingPick } from "./guest-wedding-pick";
import { guestsTitle, householdsWords, newHouseholdHref } from "./guests.format";
import { useGuestPermissions } from "./use-guest-permissions";
import type { GuestWeddings } from "./use-guest-weddings";
import type { GuestsState } from "./use-guests-state";

export interface GuestsHeaderProps {
  readonly state: GuestsState;
  readonly weddings: GuestWeddings;
  readonly counts: GuestCounts | undefined;
}

interface AddProps {
  readonly projectId: string | null;
  readonly isWide: boolean;
}

function AddHouseholdButton({ projectId, isWide }: AddProps) {
  const link = usePageLink();
  return (
    <Button
      size={isWide ? "md" : "sm"}
      icon="plus"
      {...link(newHouseholdHref(projectId))}
      accessibilityLabel="Add a household"
      testID="guests-add"
    >
      {isWide ? "Add a household" : undefined}
    </Button>
  );
}

/** In how many households they are, and whose they are where there is no picker to say so. */
function subtitleOf({ state, weddings, counts }: GuestsHeaderProps): string | undefined {
  const only = weddings.items.length === 1 ? weddings.items[0]?.name : undefined;
  const households = counts ? householdsWords(counts.households) : undefined;
  return state.projectId === undefined
    ? undefined
    : [only, households].filter(Boolean).join(", ") || undefined;
}

/** Whose wedding, and a search: side by side, or one under the other on a phone. */
function PickAndSearch({ state, weddings }: Pick<GuestsHeaderProps, "state" | "weddings">) {
  const { isWide } = useWindowClass();
  return (
    <Stack gap={3} className="lg:flex-row lg:items-end">
      <GuestWeddingPick
        weddings={weddings}
        value={state.projectId ?? null}
        onChange={state.setWedding}
        className={isWide ? "w-72" : "w-full"}
      />
      <SearchField
        label="Name or mobile"
        onSearch={state.setSearch}
        className={isWide ? "w-72" : "w-full"}
        testID="guests-search"
      />
    </Stack>
  );
}

/**
 * The guests' header (Admin-Guests): how many there are and in how many households, whose wedding, a search, and the way
 * to add a household.
 *
 *   <GuestsHeader state={state} weddings={weddings} counts={counts} />
 */
export function GuestsHeader(props: GuestsHeaderProps) {
  const { state, weddings, counts } = props;
  const { isWide } = useWindowClass();
  const { canOpen, canCreate } = useGuestPermissions();
  const isMeKnown = useMe().data !== undefined;
  if (isMeKnown && !canOpen) return <ScreenHeader title="Guests" />;
  const add = canCreate ? (
    <AddHouseholdButton projectId={state.projectId ?? null} isWide={isWide} />
  ) : null;
  return (
    <Stack gap={4.5}>
      <ScreenHeader
        title={guestsTitle(counts)}
        subtitle={subtitleOf(props)}
        trailing={isWide ? undefined : add}
        actions={isWide ? add : undefined}
      />
      <PickAndSearch state={state} weddings={weddings} />
    </Stack>
  );
}
