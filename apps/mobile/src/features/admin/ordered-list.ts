import type { OrderedRowActions } from "./ordered-row";

/**
 * The list with one of its lines a place up (-1) or down (1); as it was for a move past either end.
 *
 * @example
 * moved(["a", "b", "c"], 2, -1); // ["a", "c", "b"]
 */
export function moved<T>(items: readonly T[], index: number, by: -1 | 1): T[] {
  const next = [...items];
  const to = index + by;
  const [item] = next.slice(index, index + 1);
  if (item === undefined || to < 0 || to >= next.length) return next;
  next.splice(index, 1);
  next.splice(to, 0, item);
  return next;
}

export interface ListMoves<T> {
  readonly items: readonly T[];
  readonly index: number;
  readonly setItems: (items: T[]) => void;
  readonly onEdit: () => void;
}

/** The moves of one line in its working copy. The last line there is can't be removed. */
export const rowActions = <T>({
  items,
  index,
  setItems,
  onEdit,
}: ListMoves<T>): OrderedRowActions => ({
  onEdit,
  onUp: index > 0 ? () => setItems(moved(items, index, -1)) : undefined,
  onDown: index < items.length - 1 ? () => setItems(moved(items, index, 1)) : undefined,
  onRemove: items.length > 1 ? () => setItems(items.filter((_, at) => at !== index)) : undefined,
});
