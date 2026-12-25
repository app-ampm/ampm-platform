import {
  createContext,
  useCallback,
  useEffect,
  useRef,
  type ComponentRef,
  type RefObject,
} from "react";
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

import {
  scrollToKeep,
  scrollToShow,
  type FormBox,
  type Typing,
  type View,
} from "./typed-field-scroll";
import { useReducedMotion } from "./use-reduced-motion";

/** Android brings the box being typed in into view itself, though not the button under it. */
const isOurs = (): boolean => Platform.OS === "ios";

/** Whether a list needs this hook's help here: a browser does all of it. */
export const needsHelp = (): boolean => Platform.OS !== "web";

type List = ComponentRef<typeof ScrollView>;

/** A form that has one of its boxes typed in (`FormArea`). */
export interface TypedForm extends Pick<FormBox, "showsFromTop"> {
  readonly view: RefObject<ComponentRef<typeof NativeView> | null>;
}

/**
 * Where a form says that it is being typed in, for the page or the pop-up round it: the form hears of the
 * focus first. Null outside of any.
 */
export const TypedFormContext = createContext<RefObject<TypedForm | null> | null>(null);

type Field = ReturnType<typeof TextInput.State.currentlyFocusedInput>;

/** What the list says of itself, and what the keyboard covers of it when it does not make it shorter. */
interface Standing {
  readonly offset: number;
  readonly height: number;
  readonly content: number;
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
 * The list's own box being typed in, and the form it is in. A pop-up opened from a page is a child of it, so
 * the page hears of the pop-up's boxes and would measure them as if they were in it. The innermost list takes
 * the box, and what stands behind it hears nothing.
 */
function useOwnField(
  scroll: RefObject<List | null>,
  standing: RefObject<Standing>,
  endsWithButton: boolean,
) {
  const own = useRef<Field>(null);
  const form = useRef<TypedForm | null>(null);
  const typedForm = useRef<TypedForm | null>(null);
  const take = useCallback((event: FocusEvent) => {
    event.stopPropagation();
    own.current = TextInput.State.currentlyFocusedInput();
    form.current = typedForm.current;
    typedForm.current = null;
  }, []);
  /** Measures the form against the list's content; one that is not named is all of it, when it ends in a button. */
  const measureForm = useCallback(
    (content: ComponentRef<typeof NativeView>, done: (form: FormBox | null) => void) => {
      const named = form.current;
      const whole = { y: 0, height: standing.current.content, showsFromTop: false };
      if (!named?.view.current) return done(endsWithButton ? whole : null);
      const { showsFromTop } = named;
      named.view.current.measureLayout(content, (_x, y, _width, height) =>
        done({ y, height, showsFromTop }),
      );
    },
    [endsWithButton, standing],
  );
  /** Measures the box, while it has the focus, and its form. */
  const measure = useCallback(
    (done: (typing: Typing) => void) => {
      // A pop-up's list comes here in a browser too, whose TextInput has no such function to ask.
      if (!needsHelp() || !(isOurs() || endsWithButton || form.current)) return;
      const content = scroll.current?.getInnerViewRef();
      const input = TextInput.State.currentlyFocusedInput();
      if (!content || !input || input !== own.current) return;
      input.measureLayout(content, (_x, y, _width, height) =>
        measureForm(content, (whole) => done({ field: { y, height }, form: whole })),
      );
    },
    [endsWithButton, measureForm, scroll],
  );
  return { typedForm, take, measure };
}

/** Scrolls the list to its box, and along with it as it grows. */
function useScrollToField(
  scroll: RefObject<List | null>,
  standing: RefObject<Standing>,
  endsWithButton: boolean,
) {
  const { typedForm, take, measure } = useOwnField(scroll, standing, endsWithButton);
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
  return { typedForm, take, reveal, follow };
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
  const standing = useRef<Standing>({ offset: 0, height: 0, content: 0, covered: 0, above });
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
   * The last thing in the list is its button, as in a pop-up without a foot: a box in no form of its own is
   * typed in down to that.
   */
  readonly endsWithButton?: boolean;
  /** How much of the list something hides at its top: the strip behind the phone's clock. */
  readonly above?: number;
}

/**
 * Keeps the box being typed in above the keyboard in a scroll view, and the button of the form it is in
 * (`FormArea`) wherever there is room for both. iOS does the first for a box of one line and forgets one of
 * several: it stays under the keyboard, and so does the line being written as the box grows.
 *
 *   const { scroll, typedForm, ...list } = useTypedFieldInView();
 *   <ScrollView ref={scroll} {...list}>
 *     <TypedFormContext value={typedForm}>…</TypedFormContext>
 *   </ScrollView>
 */
export function useTypedFieldInView({
  isInset = false,
  endsWithButton = false,
  above = 0,
}: TypedFieldInViewOptions = {}) {
  const scroll = useRef<List>(null);
  const { standing, change, ...tracking } = useStanding(above);
  const { typedForm, take, reveal, follow } = useScrollToField(scroll, standing, endsWithButton);
  const bringUp = useNextFrame(reveal);

  const onFocus = useCallback(
    (event: FocusEvent) => {
      if (!needsHelp()) return;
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
  const onContentSizeChange = useCallback(
    (_width: number, content: number) => {
      change({ content });
      follow();
    },
    [change, follow],
  );
  const onCover = useCallback(
    (covered: number) => {
      if (change({ covered })) bringUp();
    },
    [bringUp, change],
  );
  useKeyboardCover(scroll, isInset, onCover);
  useKeyboardAtRest(isInset, bringUp);
  return { scroll, typedForm, onFocus, onLayout, onContentSizeChange, ...tracking };
}
