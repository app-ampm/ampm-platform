import { useState } from "react";

import type { GuestSide } from "@ampm/core";

import { NO_GUEST_FILTERS, type GuestFilters, type GuestSort } from "./guest-filters";
import type { GuestWeddings } from "./use-guest-weddings";

/** The guests picked one by one, or everyone the list is narrowed to. */
export type PickedGuests = readonly string[] | "everyone";

/**
 * Whose wedding is shown: the one somebody chose, or the one the address names; else the soonest, once the weddings are
 * read. Null is all of them, undefined not known yet.
 */
function useShownWedding(weddings: GuestWeddings, opensAt: string | undefined) {
  const [chosen, setChosen] = useState<string | null | undefined>(opensAt);
  const [address, setAddress] = useState(opensAt);
  // The same page opened from another wedding: its address says which.
  if (address !== opensAt) {
    setAddress(opensAt);
    if (opensAt) setChosen(opensAt);
  }
  const soonest = weddings.isPending ? undefined : (weddings.items[0]?.id ?? null);
  return { projectId: chosen === undefined ? soonest : chosen, choose: setChosen };
}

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

/**
 * The list's state (TW-50): the wedding, the words searched for, the side, the filters and whether they are open, the
 * order, and the guests picked. Held above every width, so a window crossing 768 keeps it.
 */
export function useGuestsState(weddings: GuestWeddings, opensAt: string | undefined) {
  const { projectId, choose } = useShownWedding(weddings, opensAt);
  const [search, setSearch] = useState("");
  const [side, setSide] = useState<GuestSide | null>(null);
  const [filters, setFilters] = useState<GuestFilters>(NO_GUEST_FILTERS);
  const [sort, setSort] = useState<GuestSort>("name");
  const [areFiltersOpen, setFiltersOpen] = useState(false);
  const picking = usePicking();
  return {
    projectId,
    /** Another wedding has other functions and other guests: what was chosen of these is let go. */
    setWedding: (next: string | null): void => {
      choose(next);
      setFilters(NO_GUEST_FILTERS);
      setSide(null);
      picking.stopPicking();
    },
    search,
    setSearch,
    side,
    setSide,
    filters,
    setFilters,
    sort,
    setSort,
    areFiltersOpen,
    toggleFilters: () => setFiltersOpen((isOpen) => !isOpen),
    ...picking,
  };
}

export type GuestsState = ReturnType<typeof useGuestsState>;
