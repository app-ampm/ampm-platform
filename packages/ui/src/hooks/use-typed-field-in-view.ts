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
  type View as NativeView,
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
  /** How much of that something hides at the top: the strip behind the phone's clock. */
  readonly above?: number;
}

/** The box being typed in, and the form it is in when the page names one (`TypedFieldInViewOptions`). */
interface Typing {
  readonly field: Box;
  readonly form: Box | null;
}

/** Kept clear between the box and the fold, so its edge shows. */
const CLEAR = 16;

/** Less of a box than this past the fold is only the space under its last line: that line still shows. */
const UNDER_LAST_LINE = 16;

const holds = (form: Box, { y, height }: Box): boolean =>
  y >= form.y && y + height <= form.y + form.height;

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
  const top = view.offset + (view.above ?? 0);
  const down = Math.min(pastFold(box, view) + CLEAR, box.y - CLEAR - top);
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

/** The further of two scrolls down, either of which may not be needed. */
const further = (one: number | null, other: number | null): number | null =>
  one === null || other === null ? (one ?? other) : Math.max(one, other);

/**
 * How far to scroll so a form shows down to its button while one of its boxes is being typed in. Where the
 * keyboard leaves too little room for that, the form shows from its top, and never without the box itself.
 */
export const scrollToShow = ({ field, form }: Typing, view: View): number | null =>
  further(scrollToReveal(field, view), form && scrollToReveal(form, view));

/** The same after the content changed: a line under the box, say, that pushes the button down. */
export function scrollToKeep(now: Typing, before: Typing | null, view: View): number | null {
  const showed = Boolean(before?.form && pastFold(before.form, view) < UNDER_LAST_LINE);
  return further(
    scrollToFollow(now.field, before?.field ?? null, view),
    showed && now.form ? scrollToReveal(now.form, view) : null,
  );
}

/** Android and a browser bring the box being typed in into view themselves. */
const isOurs = (): boolean => Platform.OS === "ios";

/** Whether a list needs this hook's help here: for the button under the box, Android does as well. */
export const needsHelp = (hasForm: boolean): boolean =>
  isOurs() || (hasForm && Platform.OS === "android");

type List = ComponentRef<typeof ScrollView>;
export type FormRef = RefObject<ComponentRef<typeof NativeView> | null>;
type Field = ReturnType<typeof TextInput.State.currentlyFocusedInput>;

/** What the list says of itself, and what the keyboard covers of it when it does not make it shorter. */
interface Standing {
  readonly offset: number;
  readonly height: number;
  readonly covered: number;
  readonly above: number;
}

const viewOf = ({ offset, height, covered, above }: Standing): View => ({
  offset,
  viewport: height - covered,
  above,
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
function useOwnField(scroll: RefObject<List | null>, form: FormRef | undefined) {
  const own = useRef<Field>(null);
  const take = useCallback((event: FocusEvent) => {
    event.stopPropagation();
    own.current = TextInput.State.currentlyFocusedInput();
  }, []);
  /** Measures it against the list's content, while it has the focus, and the form when it is in that. */
  const measure = useCallback(
    (done: (typing: Typing) => void) => {
      // A pop-up's list comes here in a browser too, whose TextInput has no such function to ask.
      if (!needsHelp(form !== undefined)) return;
      const content = scroll.current?.getInnerViewRef();
      const input = TextInput.State.currentlyFocusedInput();
      if (!content || !input || input !== own.current) return;
      input.measureLayout(content, (_x, y, _width, height) => {
        const field = { y, height };
        if (!form?.current) return done({ field, form: null });
        form.current.measureLayout(content, (_formX, formY, _formWidth, formHeight) => {
          const whole = { y: formY, height: formHeight };
          done({ field, form: holds(whole, field) ? whole : null });
        });
      });
    },
    [form, scroll],
  );
  return { take, measure };
}

/** Scrolls the list to its box, and along with it as it grows. */
function useScrollToField(
  scroll: RefObject<List | null>,
  standing: RefObject<Standing>,
  form: FormRef | undefined,
) {
  const { take, measure } = useOwnField(scroll, form);
  const known = useRef<Typing | null>(null);
  const slides = !useReducedMotion();

  const reveal = useCallback(
    () =>
      measure((typing) => {
        known.current = typing;
        const y = scrollToShow(typing, viewOf(standing.current));
        if (y !== null) scroll.current?.scrollTo({ y, animated: slides });
      }),
    [measure, scroll, slides, standing],
  );
  const follow = useCallback(
    () =>
      measure((typing) => {
        const y = scrollToKeep(typing, known.current, viewOf(standing.current));
        known.current = typing;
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

/** Keeps count of where the list stands, `above` being hidden at its top. */
function useStanding(above: number) {
  const standing = useRef<Standing>({ offset: 0, height: 0, covered: 0, above });
  useEffect(() => {
    standing.current = { ...standing.current, above };
  }, [above]);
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
  /**
   * The form on the page, its button at its foot. While one of its boxes is being typed in, the button shows
   * above the keyboard too, wherever there is room for it.
   */
  readonly form?: FormRef | undefined;
  /** How much of the list something hides at its top: the strip behind the phone's clock. */
  readonly above?: number;
}

/**
 * Keeps the box being typed in above the keyboard in a scroll view. iOS does that for a box of one line
 * and forgets one of several: it stays under the keyboard, and so does the line being written as the box
 * grows.
 *
 *   const { scroll, ...list } = useTypedFieldInView();
 *   <ScrollView ref={scroll} {...list}>…</ScrollView>
 */
export function useTypedFieldInView({
  isInset = false,
  form,
  above = 0,
}: TypedFieldInViewOptions = {}) {
  const scroll = useRef<List>(null);
  const { standing, change, ...tracking } = useStanding(above);
  const { take, reveal, follow } = useScrollToField(scroll, standing, form);
  const bringUp = useNextFrame(reveal);

  const onFocus = useCallback(
    (event: FocusEvent) => {
      if (!needsHelp(form !== undefined)) return;
      take(event);
      bringUp();
    },
    [bringUp, form, take],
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
