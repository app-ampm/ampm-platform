import { createContext, use, useMemo, useRef, useState } from "react";

/** Tells whoever listens that the page they are on has moved. Null where nothing says so. */
export interface ScrollMoves {
  /** Listens until the function it answers is called. */
  readonly listen: (listener: () => void) => () => void;
}

const ScrollMovesContext = createContext<ScrollMoves | null>(null);

/** Around what scrolls: `moves` of `useScrollMoves`. */
export const ScrollMovesProvider = ScrollMovesContext;

export const useScrollMovesHere = (): ScrollMoves | null => use(ScrollMovesContext);

/**
 * For a scroll view of its own: what to give the provider around its content, and what to call as it scrolls. That is
 * undefined until something inside listens, so that a page without a long list hears nothing of its scrolling.
 *
 *   const { moves, onScroll } = useScrollMoves();
 *   <ScrollView onScroll={onScroll}><ScrollMovesProvider value={moves}>…</ScrollMovesProvider></ScrollView>
 */
export function useScrollMoves(): {
  readonly moves: ScrollMoves;
  readonly onScroll: (() => void) | undefined;
} {
  const listeners = useRef(new Set<() => void>());
  const [isHeard, setHeard] = useState(false);
  const moves = useMemo<ScrollMoves>(
    () => ({
      listen: (listener) => {
        listeners.current.add(listener);
        setHeard(true);
        return () => {
          listeners.current.delete(listener);
          setHeard(listeners.current.size > 0);
        };
      },
    }),
    [],
  );
  const onScroll = (): void => listeners.current.forEach((listener) => listener());
  return { moves, onScroll: isHeard ? onScroll : undefined };
}
