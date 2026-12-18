import { useState } from "react";

import { NO_LEAD_FILTERS, type LeadFilters } from "./lead-filters";
import type { PipelineView } from "./pipeline-actions";

/**
 * The pipeline's screen state (T2, TW-10): the view, the Closed chip, the filters and whether they are
 * shown, the New lead sheet, and the leads picked for bulk assign. Held above every width, so a window
 * crossing 768 or 1024 keeps it. `wide` only sets whether the filters start shown.
 */
export function usePipelineState(wide: boolean) {
  const [view, setView] = useState<PipelineView>("board");
  const [showClosed, setShowClosed] = useState(false);
  const [filters, setFilters] = useState<LeadFilters>(NO_LEAD_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(wide);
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
