import { useState } from "react";

/** From here the groups start folded: a budget of hundreds of lines is read by its sums first. */
const FOLDED_FROM = 60;

const NONE: ReadonlySet<string> = new Set();

/**
 * Which groups of the workbook are folded: none to start with, or all of them in a long budget.
 *
 *   const { isFolded, onFold } = useFolded(rows.length);
 */
export function useFolded(lines: number): {
  readonly isFolded: (key: string) => boolean;
  readonly onFold: (key: string) => void;
} {
  // Those turned the other way from how they start.
  const [turned, setTurned] = useState(NONE);
  const startsFolded = lines >= FOLDED_FROM;
  return {
    isFolded: (key) => turned.has(key) !== startsFolded,
    onFold: (key) =>
      setTurned((before) => {
        const next = new Set(before);
        if (!next.delete(key)) next.add(key);
        return next;
      }),
  };
}
