import { useState } from "react";

import type { GuestSide } from "@ampm/core";

import {
  filtersFrom,
  guestFilterCount,
  NO_GUEST_FILTERS,
  type GuestFilters,
  type GuestsNarrowed,
  type GuestSort,
} from "./guest-filters";
import type { GuestWeddings } from "./use-guest-weddings";
import { useShownWedding } from "./use-shown-wedding";

/** The guests picked one by one, or everyone the list is narrowed to. */
export type PickedGuests = readonly string[] | "everyone";

/** The guests being picked to change at once; null while nobody is. */
function usePicking() {
  const [picked, setPicked] = useState<PickedGuests | null>(null);
  const togglePicked = (id: string): void =>
    setPicked((now) => {
      const ids = now === null || now === "everyone" ? [] : now;
      return ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id];
    });
  return {
    picked,
    setPicked,
    togglePicked,
    startPicking: () => setPicked([]),
    stopPicking: () => setPicked(null),
  };
}

/** The filters, from the address the page opens at (the headcount leads here), and whether they are open. */
function useFilters(opensAt: GuestsNarrowed) {
  const [filters, setFilters] = useState<GuestFilters>(() => filtersFrom(opensAt));
  const [areFiltersOpen, setFiltersOpen] = useState(() => guestFilterCount(filters) > 0);
  const { functionId, answer } = opensAt;
  const [address, setAddress] = useState({ functionId, answer });
  // The same page opened from another number: its address says which.
  if (address.functionId !== functionId || address.answer !== answer) {
    setAddress({ functionId, answer });
    setFilters(filtersFrom(opensAt));
  }
  const toggleFilters = (): void => setFiltersOpen((isOpen) => !isOpen);
  return { filters, setFilters, areFiltersOpen, toggleFilters };
}

/** What the list's address names: a wedding, and what it is narrowed to. */
export interface GuestsOpenAt extends GuestsNarrowed {
  readonly weddingId?: string | undefined;
}

/**
 * The list's state (TW-50): the wedding, the words searched for, the side, the filters and whether they are open, the
 * order, and the guests picked. Held above every width, so a window crossing 768 keeps it.
 */
export function useGuestsState(weddings: GuestWeddings, opensAt: GuestsOpenAt) {
  const { projectId, choose, unread } = useShownWedding(weddings, opensAt.weddingId);
  const [search, setSearch] = useState("");
  const [side, setSide] = useState<GuestSide | null>(null);
  const filtering = useFilters(opensAt);
  const [sort, setSort] = useState<GuestSort>("name");
  const picking = usePicking();
  return {
    projectId,
    unread,
    /** Another wedding has other functions and other guests: what was chosen of these is let go. */
    setWedding: (next: string | null): void => {
      choose(next);
      filtering.setFilters(NO_GUEST_FILTERS);
      setSide(null);
      picking.stopPicking();
    },
    search,
    setSearch,
    side,
    setSide,
    sort,
    setSort,
    ...filtering,
    ...picking,
  };
}

export type GuestsState = ReturnType<typeof useGuestsState>;
