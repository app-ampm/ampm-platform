import { useCallback, useRef, type ComponentRef } from "react";
import {
  Platform,
  TextInput,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
} from "react-native";

import { useReducedMotion } from "./use-reduced-motion";

/** A box in a scrolling list: how far down the content it starts, and how tall it is. */
interface Box {
  readonly y: number;
  readonly height: number;
}

/** How far the list is scrolled, and how much of it shows. */
interface View {
  readonly offset: number;
  readonly viewport: number;
}

/** Kept clear between the box and the fold, so its edge shows. */
const CLEAR = 16;

/** How far past the fold a box reaches; nothing, or less, when it shows to its foot. */
const pastFold = (box: Box, { offset, viewport }: View): number =>
  box.y + box.height - (offset + viewport);

/**
 * How far to scroll so a box below the fold shows whole, or from its top when it is taller than the
 * room; null when it shows already, or before the list is measured. The scroll view itself stops at the
 * end of its content.
 */
export function scrollToReveal(box: Box, view: View): number | null {
  if (view.viewport <= 0) return null;
  const down = Math.min(pastFold(box, view) + CLEAR, box.y - CLEAR - view.offset);
  return down > 0 ? view.offset + down : null;
}

/**
 * How far to scroll after the content changed, so a box that showed to its foot still does: whoever writes
 * at its end sees the line they are on. Null for a box whose foot was out of view already, as it is for
 * someone writing higher up in a long one.
 */
export function scrollToFollow(box: Box, before: Box | null, view: View): number | null {
  // A fraction of a pixel past the fold is still in view.
  const wasShown = before !== null && pastFold(before, view) < 1;
  const down = pastFold(box, view) + CLEAR;
  return wasShown && down > 0 ? view.offset + down : null;
}

/** Android and a browser bring the box being typed in into view themselves. */
const isOurs = (): boolean => Platform.OS === "ios";

/** Measures the box being typed in against the scroll view's content, when there is one in it. */
function measureTypedBox(scroll: ComponentRef<typeof ScrollView> | null, done: (box: Box) => void) {
  const content = isOurs() ? scroll?.getInnerViewRef() : null;
  const field = content ? TextInput.State.currentlyFocusedInput() : null;
  if (content && field) field.measureLayout(content, (_x, y, _w, height) => done({ y, height }));
}

/** Where the list stands: how far it is scrolled is told by the list, how much of it shows by its layout. */
function useListView() {
  const view = useRef<View>({ offset: 0, viewport: 0 });
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    view.current = { ...view.current, offset: event.nativeEvent.contentOffset.y };
  }, []);
  return { view, onScroll, scrollEventThrottle: 16 };
}

/**
 * Keeps the box being typed in above the fold of a scroll view that the keyboard makes shorter. iOS does
 * that for a box of one line and forgets one of several: it stays under the keyboard, and so does the
 * line being written as the box grows.
 *
 *   const { scroll, ...list } = useTypedFieldInView();
 *   <ScrollView ref={scroll} {...list}>…</ScrollView>
 */
export function useTypedFieldInView() {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { view, ...tracking } = useListView();
  const known = useRef<Box | null>(null);
  const slides = !useReducedMotion();

  const reveal = useCallback(
    () =>
      measureTypedBox(scroll.current, (box) => {
        known.current = box;
        const y = scrollToReveal(box, view.current);
        if (y !== null) scroll.current?.scrollTo({ y, animated: slides });
      }),
    [slides, view],
  );
  const follow = useCallback(
    () =>
      measureTypedBox(scroll.current, (box) => {
        const y = scrollToFollow(box, known.current, view.current);
        known.current = box;
        // At once: the next line may be typed before a slide has ended.
        if (y !== null) scroll.current?.scrollTo({ y, animated: false });
      }),
    [view],
  );
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { height } = event.nativeEvent.layout;
      const isShorter = height < view.current.viewport;
      view.current = { ...view.current, viewport: height };
      if (isShorter) reveal();
    },
    [reveal, view],
  );
  return { scroll, onFocus: reveal, onLayout, onContentSizeChange: follow, ...tracking };
}
