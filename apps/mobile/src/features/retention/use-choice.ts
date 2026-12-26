import { useState } from "react";

export interface Choice {
  /** The ticked ones that are still there. */
  readonly live: readonly string[];
  /** Whether "Choose all" has anything to tick. */
  readonly hasAll: boolean;
  /** Whether every one that "Choose all" ticks is ticked. */
  readonly isAll: boolean;
  has(id: string): boolean;
  toggle(id: string, on: boolean): void;
  toggleAll(): void;
  clear(): void;
}

/**
 * What is ticked in one list: each by its own box, or all at once. `ofAll` are those "Choose all" ticks, when some of the
 * list are ticked by hand alone.
 *
 *   const choice = useChoice(forms.map(({ requestId }) => requestId));
 */
export function useChoice(ids: readonly string[], ofAll: readonly string[] = ids): Choice {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const isAll = ofAll.length > 0 && ofAll.every((id) => chosen.has(id));
  return {
    live: ids.filter((id) => chosen.has(id)),
    hasAll: ofAll.length > 0,
    isAll,
    has: (id) => chosen.has(id),
    toggle: (id, on) =>
      setChosen((current) => {
        const next = new Set(current);
        if (on) next.add(id);
        else next.delete(id);
        return next;
      }),
    toggleAll: () => setChosen(isAll ? new Set() : new Set(ofAll)),
    clear: () => setChosen(new Set()),
  };
}
