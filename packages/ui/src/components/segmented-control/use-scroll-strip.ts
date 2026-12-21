import { useCallback, useRef, useState, type ComponentRef } from "react";
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
} from "react-native";

import { useReducedMotion } from "../../hooks/use-reduced-motion";
import type { TabSlot } from "../../lib/tab-positions";

/** How far a strip is scrolled, how much of it shows, and how long it is. */
export interface StripExtent {
  readonly offset: number;
  readonly viewport: number;
  readonly content: number;
}

/** Which ends of a strip hide segments. */
export interface StripEdges {
  readonly start: boolean;
  readonly end: boolean;
}

/** The track's own padding, and the fraction of a pixel a browser may stop short: nothing hides there. */
const EDGE_SLACK = 4;
/** An arrow moves most of the strip along, so the last segment seen is still in view after it. */
const PAGE_FRACTION = 0.7;
/** Often enough for an arrow to go as the strip reaches its end. */
export const SCROLL_THROTTLE_MS = 32;

/**
 * The scroll offset that centres a segment in a strip `viewport` wide, or null before both are laid
 * out. Never negative; the scroll views clamp an offset past the far end themselves.
 */
export function centredScrollX(frame: TabSlot | undefined, viewport: number): number | null {
  if (!frame || viewport <= 0) return null;
  return Math.max(0, frame.x + frame.width / 2 - viewport / 2);
}

/** The ends that hide segments; neither while the strip is not laid out or everything fits. */
export function hiddenEdges({ offset, viewport, content }: StripExtent): StripEdges {
  if (viewport <= 0) return { start: false, end: false };
  const reach = content - viewport;
  return { start: reach > EDGE_SLACK && offset > EDGE_SLACK, end: reach - offset > EDGE_SLACK };
}

/** Where an arrow takes the strip: most of a strip along, within its ends. */
export function pagedScrollX(extent: StripExtent, direction: 1 | -1): number {
  const target = Math.round(extent.offset + direction * extent.viewport * PAGE_FRACTION);
  return Math.min(Math.max(0, target), Math.max(0, extent.content - extent.viewport));
}

/** The strip's measured extent, and which of its ends hide segments. */
function useStripExtent() {
  const extent = useRef<StripExtent>({ offset: 0, viewport: 0, content: 0 });
  const [edges, setEdges] = useState<StripEdges>({ start: false, end: false });
  const measure = useCallback((change: Partial<StripExtent>) => {
    extent.current = { ...extent.current, ...change };
    const next = hiddenEdges(extent.current);
    setEdges((known) => (known.start === next.start && known.end === next.end ? known : next));
  }, []);
  return { extent, edges, measure };
}

/**
 * Drives a scrolling strip of segments. It keeps the selected one in view: centred once laid out (a
 * screen opened on "Rates"), and slid to the centre when the selection changes or a segment before it
 * moves it. A segment the Tab key moves to is centred too: a browser stops as soon as it is in view,
 * which can be under an arrow. It also says which ends hide segments, and moves the strip along for
 * the arrows there. Reduced motion jumps.
 *
 *   const { scroll, edges, page, row, onViewportLayout, ...strip } = useScrollStrip();
 */
export function useScrollStrip() {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const selected = useRef<TabSlot | undefined>(undefined);
  const { extent, edges, measure } = useStripExtent();
  const animated = !useReducedMotion();
  const centre = useCallback(
    (frame: TabSlot | undefined, slides: boolean) => {
      const x = centredScrollX(frame, extent.current.viewport);
      if (x !== null) scroll.current?.scrollTo({ x, animated: slides });
    },
    [extent],
  );
  const onSelectedFrame = useCallback(
    (frame: TabSlot) => {
      const isPlaced = selected.current !== undefined;
      selected.current = frame;
      centre(frame, isPlaced && animated);
    },
    [centre, animated],
  );
  return {
    scroll,
    edges,
    row: {
      onSelectedFrame,
      onKeyboardFrame: (frame: TabSlot | undefined) => centre(frame, animated),
    },
    onViewportLayout: (event: LayoutChangeEvent) => {
      measure({ viewport: event.nativeEvent.layout.width });
      centre(selected.current, false);
    },
    onContentSizeChange: (content: number) => measure({ content }),
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) =>
      measure({ offset: event.nativeEvent.contentOffset.x }),
    page: (direction: 1 | -1) =>
      scroll.current?.scrollTo({ x: pagedScrollX(extent.current, direction), animated }),
  };
}
