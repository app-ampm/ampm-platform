import { useState } from "react";

import { NO_LEAD_FILTERS, type LeadFilters } from "./lead-filters";

/** The two ways a desk shows the leads: columns by stage, or rows. */
export type PipelineView = "board" | "list";

/**
 * The leads' screen state (TW-10): board or list, whether closed leads show, the search, the filters
 * and whether they are open, "Needs a call", the New lead sheet, and the leads picked for bulk assign.
 * Held above every width, so a window crossing 768 or 1024 keeps it. The new look opens on the list.
 */
export function usePipelineState(opensOn: PipelineView = "board") {
  const [view, setView] = useState<PipelineView>(opensOn);
  const [showClosed, setShowClosed] = useState(false);
  const [filters, setFilters] = useState<LeadFilters>(NO_LEAD_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [words, setWords] = useState("");
  const [onlyDue, setOnlyDue] = useState(false);
  const [adding, setAdding] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const toggleSelected = (id: string): void =>
    setSelected((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
  const stopSelecting = (): void => {
    setSelecting(false);
    setSelected([]);
  };
  return {
    view,
    setView,
    showClosed,
    toggleClosed: () => setShowClosed((shown) => !shown),
    filters,
    setFilters,
    filtersOpen,
    toggleFilters: () => setFiltersOpen((open) => !open),
    words,
    setWords,
    onlyDue,
    setOnlyDue,
    adding,
    setAdding,
    selecting,
    selected,
    toggleSelected,
    startSelecting: () => setSelecting(true),
    stopSelecting,
  };
}

export type PipelineState = ReturnType<typeof usePipelineState>;
