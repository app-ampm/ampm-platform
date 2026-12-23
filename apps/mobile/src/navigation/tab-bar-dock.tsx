import { useIsFocused, usePathname } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import { Animated, Easing } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { motionBezier, motionMs, spacingPx } from "@ampm/tokens";
import { AnimatedView, useReducedMotion } from "@ampm/ui";

import { isAudienceRoute } from "./chrome-audience";

/** Asks for the bar until the function it returns is called. */
type AskForBar = () => () => void;

const TabBarDockContext = createContext<AskForBar | null>(null);

/** The dock around this page, or null where every page draws its own bar (a browser). */
export function useTabBarDock(): AskForBar | null {
  return useContext(TabBarDockContext);
}

/** Stands in a page where its bar would be, and has the dock show the one bar while the page is in front. */
export function DockedTabBar({ askForBar }: { readonly askForBar: AskForBar }) {
  const isInFront = useIsFocused();
  // Before the frame is drawn: from one page with a bar to the next there is never a moment without.
  useLayoutEffect(() => (isInFront ? askForBar() : undefined), [isInFront, askForBar]);
  return null;
}

/** The strip the bar lies in, over the home indicator: the room `Screen` keeps for it. */
const BAR_ROOM = spacingPx["24"];
const ARRIVE = { duration: motionMs.slow, easing: Easing.bezier(...motionBezier.decelerate) };
const LEAVE = { duration: motionMs.base, easing: Easing.bezier(...motionBezier.accelerate) };

/** The bar's way in from below the screen's edge and out again; `isGone` once it is out. */
function useBarMove(isWanted: boolean) {
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [away] = useState(() => new Animated.Value(1));
  const [isGone, setIsGone] = useState(true);
  if (isWanted && isGone) setIsGone(false);
  useEffect(() => {
    const { duration, easing } = isWanted ? ARRIVE : LEAVE;
    const move = Animated.timing(away, {
      toValue: isWanted ? 0 : 1,
      duration: reducedMotion ? motionMs.instant : duration,
      easing,
      useNativeDriver: true,
    });
    move.start(({ finished }) => {
      if (finished && !isWanted) setIsGone(true);
    });
    return () => move.stop();
  }, [away, isWanted, reducedMotion]);
  const height = BAR_ROOM + insets.bottom;
  const translateY = away.interpolate({ inputRange: [0, 1], outputRange: [0, height] });
  return { isGone, height, translateY };
}

interface MovingBarProps {
  readonly isWanted: boolean;
  readonly children: ReactNode;
}

/**
 * The bar over the pages: it lets every touch beside it through, and all of them once it is leaving. Its
 * layer is the strip at the foot and no more, so a screen reader comes to it after the page.
 */
function MovingBar({ isWanted, children }: MovingBarProps) {
  const { isGone, height, translateY } = useBarMove(isWanted);
  if (isGone) return null;
  return (
    <AnimatedView
      className="absolute inset-x-0 bottom-0"
      style={{ height, transform: [{ translateY }] }}
      pointerEvents={isWanted ? "box-none" : "none"}
      accessibilityElementsHidden={!isWanted}
      importantForAccessibility={isWanted ? "auto" : "no-hide-descendants"}
      testID="tab-bar-dock"
    >
      {children}
    </AnimatedView>
  );
}

export interface TabBarDockProps {
  /** The one bar, drawn over the pages. */
  readonly bar: ReactNode;
  /** The stack of pages. */
  readonly children: ReactNode;
}

/**
 * The phone app's one tab bar. It lies over the stack instead of inside each page, so it stays where it is
 * while the pages move beneath it. A page asks for it by handing `<AppTabBar />` to its `Screen`, as ever,
 * which also keeps the room for it; the bar slides below the edge for a page that has none (a hotel, a
 * chat) and back up after it. Off the workspace's and the portal's pages it is gone at once: whoever
 * signs out leaves nothing behind that would ask `/me` again.
 *
 *   <TabBarDock bar={<AppTabBar />}><Stack /></TabBarDock>
 */
export function TabBarDock({ bar, children }: TabBarDockProps) {
  const [asking, setAsking] = useState(0);
  const askForBar = useCallback<AskForBar>(() => {
    setAsking((count) => count + 1);
    return () => setAsking((count) => count - 1);
  }, []);
  const isSomeonesPage = isAudienceRoute(usePathname());
  return (
    <>
      <TabBarDockContext value={askForBar}>{children}</TabBarDockContext>
      {/* After the pages, so it lies over them, and a screen reader and the keyboard meet it last. */}
      {isSomeonesPage ? <MovingBar isWanted={asking > 0}>{bar}</MovingBar> : null}
    </>
  );
}
