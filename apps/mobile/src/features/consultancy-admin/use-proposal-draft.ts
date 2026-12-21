import { useRef, useState } from "react";

import {
  changeLine,
  EMPTY_TOTALS,
  emptyLine,
  type LineDraft,
  type LinePatch,
  type TotalsDraft,
} from "./proposal-draft";

export interface ProposalDraftState {
  readonly lines: {
    readonly items: readonly LineDraft[];
    readonly add: () => void;
    readonly remove: (key: number) => void;
    readonly update: (key: number, patch: LinePatch) => void;
  };
  readonly totals: TotalsDraft;
  readonly setTotal: (patch: Partial<TotalsDraft>) => void;
}

/**
 * The proposal's text state: the lines (keys unique for the life of the page, so a row keeps its own
 * field state when an earlier one goes) and the totals. A new proposal starts empty; an edit starts from
 * the saved draft.
 */
export function useProposalDraft(
  initial: { readonly totals: TotalsDraft; readonly lines: readonly LineDraft[] } = {
    totals: EMPTY_TOTALS,
    lines: [],
  },
): ProposalDraftState {
  const [lines, setLines] = useState<readonly LineDraft[]>(initial.lines);
  const [totals, setTotals] = useState<TotalsDraft>(initial.totals);
  const nextKey = useRef(initial.lines.length);
  const add = (): void => {
    const key = nextKey.current;
    nextKey.current += 1;
    setLines((prev) => [...prev, emptyLine(key)]);
  };
  const remove = (key: number): void => setLines((prev) => prev.filter((line) => line.key !== key));
  const update = (key: number, patch: LinePatch): void =>
    setLines((prev) => prev.map((line) => (line.key === key ? changeLine(line, patch) : line)));
  const setTotal = (patch: Partial<TotalsDraft>): void =>
    setTotals((prev) => ({ ...prev, ...patch }));
  return { lines: { items: lines, add, remove, update }, totals, setTotal };
}
