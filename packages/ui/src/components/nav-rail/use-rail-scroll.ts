import { useCallback, useRef, useState, type ComponentRef } from "react";
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
} from "react-native";

import { useReducedMotion } from "../../hooks/use-reduced-motion";
import {
  hiddenEdges,
  pagedScrollX,
  type StripEdges,
  type StripExtent,
} from "../segmented-control/use-scroll-strip";

/** A row of the menu: how far down the list it starts, and how tall it is. */
export interface RailSlot {
  readonly y: number;
  readonly height: number;
}

/** The room an arrow takes at an end of the list: a row under it counts as hidden. */
const ARROW = 44;

/**
 * How far to scroll so a row stands in view, clear of the arrows; null when it does already, or before
 * the list is laid out. A row out of view goes to the middle, so what is around it shows too.
 */
export function scrollToShow(row: RailSlot, { offset, viewport }: StripExtent): number | null {
  if (viewport <= 0) return null;
  const isShown =
    row.y >= offset + (offset > 0 ? ARROW : 0) && row.y + row.height <= offset + viewport - ARROW;
  return isShown ? null : Math.max(0, row.y + row.height / 2 - viewport / 2);
}

/**
 * Drives the menu's list when it is longer than the window: it says which ends hide rows, moves the
 * list along for the arrows there, and brings the open page into view once, when it is laid out or
 * changes, so the menu never opens with the page you are on out of sight.
 *
 *   const { edges, page, onPageLayout, ...list } = useRailScroll();
 */
export function useRailScroll() {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const extent = useRef<StripExtent>({ offset: 0, viewport: 0, content: 0 });
  const open = useRef<RailSlot | undefined>(undefined);
  const [edges, setEdges] = useState<StripEdges>({ start: false, end: false });
  const animated = !useReducedMotion();
  const measure = useCallback((change: Partial<StripExtent>) => {
    extent.current = { ...extent.current, ...change };
    const next = hiddenEdges(extent.current);
    setEdges((known) => (known.start === next.start && known.end === next.end ? known : next));
  }, []);
  const show = useCallback(() => {
    if (!open.current) return;
    const y = scrollToShow(open.current, extent.current);
    if (y !== null) scroll.current?.scrollTo({ y, animated: false });
  }, []);
  return {
    scroll,
    edges,
    page: (direction: 1 | -1) =>
      scroll.current?.scrollTo({ y: pagedScrollX(extent.current, direction), animated }),
    /** Where the open page is, measured down the whole list. */
    onOpenPage: useCallback(
      (slot: RailSlot) => {
        const isKnown = open.current?.y === slot.y && open.current.height === slot.height;
        open.current = slot;
        if (!isKnown) show();
      },
      [show],
    ),
    onLayout: (event: LayoutChangeEvent) => {
      measure({ viewport: event.nativeEvent.layout.height });
      show();
    },
    onContentSizeChange: (_width: number, content: number) => {
      measure({ content });
      show();
    },
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) =>
      measure({ offset: event.nativeEvent.contentOffset.y }),
  };
}
