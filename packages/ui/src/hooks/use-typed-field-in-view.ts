import { useCallback, useEffect, useRef, type ComponentRef, type RefObject } from "react";
import {
  Keyboard,
  Platform,
  TextInput,
  type FocusEvent,
  type KeyboardMetrics,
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

/** Less of a box than this past the fold is only the space under its last line: that line still shows. */
const UNDER_LAST_LINE = 16;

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
 * How far to scroll after the content changed, so a box that showed to its last line still does: whoever
 * writes at its end sees the line they are on. Null for a box that went on out of view already, as it does
 * for someone writing higher up in a long one.
 */
export function scrollToFollow(box: Box, before: Box | null, view: View): number | null {
  const wasShown = before !== null && pastFold(before, view) < UNDER_LAST_LINE;
  const down = pastFold(box, view) + CLEAR;
  return wasShown && down > 0 ? view.offset + down : null;
}

/** Android and a browser bring the box being typed in into view themselves. */
const isOurs = (): boolean => Platform.OS === "ios";

type List = ComponentRef<typeof ScrollView>;
type Field = ReturnType<typeof TextInput.State.currentlyFocusedInput>;

/** What the list says of itself, and what the keyboard covers of it when it does not make it shorter. */
interface Standing {
  readonly offset: number;
  readonly height: number;
  readonly covered: number;
}

const viewOf = ({ offset, height, covered }: Standing): View => ({
  offset,
  viewport: height - covered,
});

/** How much a keyboard covers of a list with its foot there: the sum iOS does for the room it makes. */
export function coveredBy({ screenY, height }: KeyboardMetrics, foot: number): number {
  // With cross-fades for transitions, one that has gone is told as having no height, at the very top.
  return height > 0 ? Math.max(foot - screenY, 0) : 0;
}

/** Tells how much of an inset list the keyboard covers, as it comes, changes its height and goes. */
function useKeyboardCover(
  scroll: RefObject<List | null>,
  isInset: boolean,
  tell: (covered: number) => void,
) {
  useEffect(() => {
    if (!isInset) return undefined;
    const subscription = Keyboard.addListener("keyboardWillChangeFrame", ({ endCoordinates }) => {
      scroll.current?.measureInWindow((_x, y, _width, height) =>
        tell(coveredBy(endCoordinates, y + height)),
      );
    });
    return () => subscription.remove();
  }, [scroll, isInset, tell]);
}

/**
 * Looks again once the keyboard has come to rest. A list that it makes shorter gets there in steps beside
 * it, and iOS stops a scroll at the end the list has by then: the last box of a form would stay below it.
 * `isOff` for a list this never happens to. Memoise `look`.
 *
 *   useKeyboardAtRest(isInset, bringUp);
 */
export function useKeyboardAtRest(isOff: boolean, look: () => void) {
  useEffect(() => {
    if (isOff || !isOurs()) return undefined;
    const subscription = Keyboard.addListener("keyboardDidShow", look);
    return () => subscription.remove();
  }, [isOff, look]);
}

/**
 * The list's own box being typed in. A pop-up opened from a page is a child of it, so the page hears of the
 * pop-up's boxes and would measure them as if they were in it. The innermost list takes the box, and what
 * stands behind it hears nothing.
 */
function useOwnField(scroll: RefObject<List | null>) {
  const own = useRef<Field>(null);
  const take = useCallback((event: FocusEvent) => {
    event.stopPropagation();
    own.current = TextInput.State.currentlyFocusedInput();
  }, []);
  /** Measures it against the list's content, while it has the focus. */
  const measure = useCallback(
    (done: (box: Box) => void) => {
      // A pop-up's list comes here in a browser too, whose TextInput has no such function to ask.
      if (!isOurs()) return;
      const content = scroll.current?.getInnerViewRef();
      const field = TextInput.State.currentlyFocusedInput();
      if (content && field && field === own.current)
        field.measureLayout(content, (_x, y, _width, height) => done({ y, height }));
    },
    [scroll],
  );
  return { take, measure };
}

/** Scrolls the list to its box, and along with it as it grows. */
function useScrollToField(scroll: RefObject<List | null>, standing: RefObject<Standing>) {
  const { take, measure } = useOwnField(scroll);
  const known = useRef<Box | null>(null);
  const slides = !useReducedMotion();

  const reveal = useCallback(
    () =>
      measure((box) => {
        known.current = box;
        const y = scrollToReveal(box, viewOf(standing.current));
        if (y !== null) scroll.current?.scrollTo({ y, animated: slides });
      }),
    [measure, scroll, slides, standing],
  );
  const follow = useCallback(
    () =>
      measure((box) => {
        const y = scrollToFollow(box, known.current, viewOf(standing.current));
        known.current = box;
        // At once: the next line may be typed before a slide has ended.
        if (y !== null) scroll.current?.scrollTo({ y, animated: false });
      }),
    [measure, scroll, standing],
  );
  return { take, reveal, follow };
}

/**
 * Does it a frame later. iOS scrolls an inset list to the line itself as the keyboard comes, and tells of
 * that just after the focus: a line low down in a long box would be lost again. A list that the keyboard
 * makes shorter hears of it before it is.
 */
function useNextFrame(act: () => void) {
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  return useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(act);
  }, [act]);
}

/** Keeps count of where the list stands. */
function useStanding() {
  const standing = useRef<Standing>({ offset: 0, height: 0, covered: 0 });
  /** Takes what has changed, and says whether less of the list shows for it. */
  const change = useCallback((what: Partial<Standing>): boolean => {
    const before = viewOf(standing.current).viewport;
    standing.current = { ...standing.current, ...what };
    return viewOf(standing.current).viewport < before;
  }, []);
  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      change({ offset: event.nativeEvent.contentOffset.y });
    },
    [change],
  );
  return { standing, change, onScroll, scrollEventThrottle: 16 };
}

export interface TypedFieldInViewOptions {
  /**
   * iOS makes the room for the keyboard inside the list, which stays as tall as it was
   * (`automaticallyAdjustKeyboardInsets`). Otherwise the keyboard makes the list shorter.
   */
  readonly isInset?: boolean;
}

/**
 * Keeps the box being typed in above the keyboard in a scroll view. iOS does that for a box of one line
 * and forgets one of several: it stays under the keyboard, and so does the line being written as the box
 * grows.
 *
 *   const { scroll, ...list } = useTypedFieldInView();
 *   <ScrollView ref={scroll} {...list}>…</ScrollView>
 */
export function useTypedFieldInView({ isInset = false }: TypedFieldInViewOptions = {}) {
  const scroll = useRef<List>(null);
  const { standing, change, ...tracking } = useStanding();
  const { take, reveal, follow } = useScrollToField(scroll, standing);
  const bringUp = useNextFrame(reveal);

  const onFocus = useCallback(
    (event: FocusEvent) => {
      if (!isOurs()) return;
      take(event);
      bringUp();
    },
    [bringUp, take],
  );
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (change({ height: event.nativeEvent.layout.height })) bringUp();
    },
    [bringUp, change],
  );
  const onCover = useCallback(
    (covered: number) => {
      if (change({ covered })) bringUp();
    },
    [bringUp, change],
  );
  useKeyboardCover(scroll, isInset, onCover);
  useKeyboardAtRest(isInset, bringUp);
  return { scroll, onFocus, onLayout, onContentSizeChange: follow, ...tracking };
}
