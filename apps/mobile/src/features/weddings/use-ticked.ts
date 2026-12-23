import { useEffect, useState } from "react";

const NONE: ReadonlySet<string> = new Set();

export interface Ticked<T> {
  /** There is one alone, so it is the one meant and nothing is ticked. */
  readonly isAlone: boolean;
  readonly chosen: readonly T[];
  readonly ticked: ReadonlySet<string>;
  readonly tick: (id: string, isOn: boolean) => void;
  readonly isAll: boolean;
  /** Ticks as many as one request takes, or unticks them all. */
  readonly tickAll: () => void;
}

/**
 * Which of a sheet's records are ticked: none each time it opens, and `most` at once.
 *
 *   const { chosen, ticked, tick } = useTicked(lines, isOpen, MAX_BUDGET_LINES_AT_ONCE);
 */
export function useTicked<T extends { readonly id: string }>(
  records: readonly T[],
  isOpen: boolean,
  most: number,
): Ticked<T> {
  const [ticked, setTicked] = useState(NONE);
  useEffect(() => {
    if (isOpen) setTicked(NONE);
  }, [isOpen]);
  const isAlone = records.length === 1;
  const chosen = isAlone ? records : records.filter(({ id }) => ticked.has(id));
  const tick = (id: string, isOn: boolean): void =>
    setTicked(
      (before) => new Set([...before].filter((each) => each !== id).concat(isOn ? id : [])),
    );
  const some = records.slice(0, most);
  const isAll = chosen.length >= some.length;
  const tickAll = (): void => setTicked(isAll ? NONE : new Set(some.map(({ id }) => id)));
  return { isAlone, chosen, ticked, tick, isAll, tickAll };
}
