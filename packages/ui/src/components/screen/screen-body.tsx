import { useState, type ReactNode } from "react";
import {
  ScrollView,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from "react-native";
import type { EdgeInsets } from "react-native-safe-area-context";

import type { ScreenEdges } from "./screen.styles";

/** A part's test ID, after the screen's own. */
export const part = (testID: string | undefined, name: string) =>
  testID ? `${testID}-${name}` : undefined;

/** Whether the page has scrolled further than `distance`, with the scroll view's props that watch it. */
function usePastTop(distance: number) {
  const [hasMoved, setHasMoved] = useState(false);
  return {
    hasMoved,
    scrollEventThrottle: 16,
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) =>
      setHasMoved(event.nativeEvent.contentOffset.y > distance),
  };
}

/** The night behind the phone's clock and battery, exactly as tall as their strip. */
function ClockStrip({ height, testID }: { height: number; testID: string | undefined }) {
  return (
    // Absolute: over the page, which scrolls beneath it.
    <View
      className="absolute inset-x-0 top-0 bg-surface"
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
  readonly refreshControl: ScrollViewProps["refreshControl"];
  readonly keyboardShouldPersistTaps: ScrollViewProps["keyboardShouldPersistTaps"];
  readonly automaticallyAdjustKeyboardInsets: boolean;
}

/**
 * The scroll view (or a plain view) inside the top and side safe areas. A page that opens on a picture
 * scrolls under the phone's clock and battery, which are white: once it has moved, a strip of the night
 * stands behind them, so a paper card passing beneath never hides them. A browser has no such strip.
 */
export function ScreenBody({
  scroll,
  children,
  insets,
  edges,
  insetBelow,
  testID,
  ...scrollProps
}: ScreenBodyProps) {
  const isUnderClock = scroll && edges === "bleed" && insets.top > 0;
  const { hasMoved, ...onScroll } = usePastTop(insets.top);
  const spacer =
    insetBelow > 0 ? <View style={{ height: insetBelow }} testID={part(testID, "inset")} /> : null;
  const body = scroll ? (
    <ScrollView
      className="flex-1"
      contentContainerClassName="grow"
      testID={part(testID, "scroll")}
      {...scrollProps}
      {...(isUnderClock ? onScroll : undefined)}
    >
      {children}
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
      {isUnderClock && hasMoved ? (
        <ClockStrip height={insets.top} testID={part(testID, "clock-strip")} />
      ) : null}
    </View>
  );
}
