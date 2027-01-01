import { useMemo, useState, type ReactNode } from "react";
import {
  ScrollView,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from "react-native";
import type { EdgeInsets } from "react-native-safe-area-context";

import {
  needsHelp,
  TypedFormContext,
  useTypedFieldInView,
  type TypedFieldInViewOptions,
} from "../../hooks/use-typed-field-in-view";
import { ScrollMovesProvider, useScrollMoves } from "../long-rows/scroll-moves";
import { usePullToRefresh } from "./pull-to-refresh";
import type { ScreenEdges } from "./screen.styles";
import { ScrollPlaceContext } from "./scroll-place";
import { useFollowEnd } from "./use-follow-end";

/** A part's test ID, after the screen's own. */
export const part = (testID: string | undefined, name: string) =>
  testID ? `${testID}-${name}` : undefined;

type ScrollListener = (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

/** The scroll view's props for whoever listens to it move; none when nobody does. */
function tellingOfScroll(...wanted: readonly (ScrollListener | false | undefined)[]) {
  const listeners = wanted.filter((listener) => typeof listener === "function");
  if (listeners.length === 0) return undefined;
  const onScroll: ScrollListener = (event) => listeners.forEach((listener) => listener(event));
  return { onScroll, scrollEventThrottle: 16 };
}

/** Whether the page has scrolled further than `distance`, with the listener that watches it. */
function usePastTop(distance: number) {
  const [hasMoved, setHasMoved] = useState(false);
  const onScroll: ScrollListener = (event) =>
    setHasMoved(event.nativeEvent.contentOffset.y > distance);
  return { hasMoved, onScroll };
}

/**
 * Scrolls to a box of several lines on iOS, whichever way the page makes room for the keyboard
 * (`keyboardAvoidance`): with a footer the scroll view gets shorter, without one iOS insets it and leaves it
 * as tall as it was. Android needs help only with the button of a form (`FormArea`), a browser with nothing.
 */
function useTypedFieldOnPage(options: TypedFieldInViewOptions) {
  const { scroll, typedForm, ...list } = useTypedFieldInView(options);
  return { scrollRef: scroll, typedForm, ...(needsHelp() ? list : undefined) };
}

/** The night behind the phone's clock and battery, which are white over a picture, exactly as tall as their strip. */
function ClockStrip({ height, testID }: { height: number; testID: string | undefined }) {
  return (
    // Absolute: over the page, which scrolls beneath it.
    <View
      className="on-night absolute inset-x-0 top-0 bg-surface"
      style={{ height }}
      pointerEvents="none"
      testID={testID}
    />
  );
}

export interface ScreenBodyProps {
  readonly scroll: boolean;
  readonly children: ReactNode;
  readonly insets: EdgeInsets;
  readonly edges: ScreenEdges;
  /** The home indicator's height, kept clear below the content when no footer takes it. */
  readonly insetBelow: number;
  /** The screen's test ID; the body adds the suffixes main, scroll or body, and inset. */
  readonly testID: string | undefined;
  readonly keyboardShouldPersistTaps: ScrollViewProps["keyboardShouldPersistTaps"];
  readonly automaticallyAdjustKeyboardInsets: boolean;
  /** Changes as the person adds to the page's foot, which the page then keeps in sight. */
  readonly followKey: number | undefined;
}

/**
 * The scroll view (or a plain view) inside the top and side safe areas. A page that opens on a picture
 * scrolls under the phone's clock and battery, which are white: once it has moved, a strip of the night
 * stands behind them, so an ivory card passing beneath never hides them. A browser has no such strip.
 */
export function ScreenBody({
  scroll,
  children,
  insets,
  edges,
  insetBelow,
  testID,
  followKey,
  ...scrollProps
}: ScreenBodyProps) {
  const isUnderClock = scroll && edges === "bleed" && insets.top > 0;
  const clock = usePastTop(insets.top);
  const above = isUnderClock ? insets.top : 0;
  const { scrollRef, typedForm, onScroll, ...typedField } = useTypedFieldOnPage({
    isInset: scrollProps.automaticallyAdjustKeyboardInsets,
    above,
  });
  const { moves, onScroll: tellRows } = useScrollMoves();
  const place = useMemo(() => ({ scroll: scrollRef, above }), [above, scrollRef]);
  const follow = useFollowEnd(scrollRef, followKey, typedField);
  const refreshControl = usePullToRefresh(edges === "bleed" ? insets.top : 0);
  const spacer =
    insetBelow > 0 ? <View style={{ height: insetBelow }} testID={part(testID, "inset")} /> : null;
  const body = scroll ? (
    <ScrollView
      ref={scrollRef}
      className="flex-1"
      contentContainerClassName="grow"
      testID={part(testID, "scroll")}
      {...scrollProps}
      {...(refreshControl && { refreshControl })}
      {...typedField}
      {...follow}
      {...tellingOfScroll(onScroll, isUnderClock && clock.onScroll, tellRows)}
    >
      <TypedFormContext value={typedForm}>
        <ScrollMovesProvider value={moves}>
          <ScrollPlaceContext value={place}>{children}</ScrollPlaceContext>
        </ScrollMovesProvider>
      </TypedFormContext>
      {spacer}
    </ScrollView>
  ) : (
    <View className="flex-1" testID={part(testID, "body")}>
      {children}
      {spacer}
    </View>
  );
  return (
    <View
      className="flex-1"
      style={{
        paddingTop: edges === "bleed" ? 0 : insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
      testID={part(testID, "main")}
    >
      {body}
      {isUnderClock && clock.hasMoved ? (
        <ClockStrip height={insets.top} testID={part(testID, "clock-strip")} />
      ) : null}
    </View>
  );
}
