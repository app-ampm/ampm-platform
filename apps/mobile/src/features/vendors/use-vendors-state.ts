import { useState } from "react";

import { NO_VENDOR_FILTERS, type VendorFilters } from "./vendor-filters";

/**
 * The list's state (TW-60): the words searched for, what vendors do, the filters and whether they are open, and the
 * vendors picked to change at once. Held above every width, so a window crossing 768 keeps it.
 */
export function useVendorsState() {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [filters, setFilters] = useState<VendorFilters>(NO_VENDOR_FILTERS);
  const [areFiltersOpen, setFiltersOpen] = useState(false);
  const [picked, setPicked] = useState<readonly string[] | null>(null);
  const togglePicked = (id: string): void =>
    setPicked((ids) =>
      ids?.includes(id) ? ids.filter((one) => one !== id) : [...(ids ?? []), id],
    );
  return {
    search,
    setSearch,
    categoryId,
    setCategoryId,
    filters,
    setFilters,
    areFiltersOpen,
    toggleFilters: () => setFiltersOpen((isOpen) => !isOpen),
    /** Null while nobody is picking. */
    picked,
    setPicked,
    togglePicked,
    startPicking: () => setPicked([]),
    stopPicking: () => setPicked(null),
  };
}

export type VendorsState = ReturnType<typeof useVendorsState>;
