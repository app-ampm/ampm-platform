import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, type LayoutChangeEvent } from "react-native";

import { motionBezier, motionMs } from "@ampm/tokens";

import { createTabPositions, type TabSlot } from "../lib/tab-positions";
import { useReducedMotion } from "./use-reduced-motion";

// react-native-web has no native animated module; the JS driver is the only one on the web.
const NATIVE_DRIVER = Platform.OS !== "web";
const EASE = Easing.bezier(...motionBezier.standard);

type Slots = Readonly<Record<string, TabSlot | undefined>>;

/** The slots with these laid over them; the same object, and the same slots in it, where none changed. */
function withSlots(previous: Slots, measured: Readonly<Record<string, TabSlot>>): Slots {
  const changed = Object.entries(measured).filter(([key, { x, width }]) => {
    const known = previous[key];
    return known?.x !== x || known.width !== width;
  });
  return changed.length === 0 ? previous : { ...previous, ...Object.fromEntries(changed) };
}

export interface TabIndicator {
  /** True once the active tab is measured and the pill sits on it; until then the tab fills itself. */
  readonly ready: boolean;
  /** The pill's offset from the start of the row. */
  readonly translateX: Animated.Value;
  /** The active tab's measured width. */
  readonly width: number;
  /** Where each tab is, once measured; a tab keeps the same object until it moves or changes width. */
  readonly slots: Slots;
  /** Every tab reports its layout here. */
  readonly onTabLayout: (key: string, event: LayoutChangeEvent) => void;
}

/**
 * Where the row's tabs are. A browser does not say when a tab moves without changing size, so the whole
 * row is measured again when any tab reports and when the tabs themselves change.
 */
function useTabSlots(keys: readonly string[]) {
  const [positions] = useState(createTabPositions);
  const [slots, setSlots] = useState<Slots>({});
  const order = keys.join("\n");
  useEffect(() => {
    setSlots((previous) => withSlots(previous, positions.read()));
  }, [order, positions]);

  const onTabLayout = useCallback(
    (key: string, event: LayoutChangeEvent) => {
      const { x, width } = event.nativeEvent.layout;
      positions.remember(key, event);
      const measured = { [key]: { x, width }, ...positions.read() };
      setSlots((previous) => withSlots(previous, measured));
    },
    [positions],
  );

  return { slots, onTabLayout };
}

/**
 * The sliding peacock pill behind the active tab or segment ("tabs and segments slide their pill":
 * TabBar, SegmentedControl). The tabs report their positions; the pill jumps to the first active tab
 * and slides (200 ms, standard ease) to each next one, or jumps every time under reduced motion.
 * Nothing is measured on the server or before the first layout, so the active tab paints its own pill
 * until `ready`, and the markup never depends on layout.
 *
 * `keys` are the row's tabs in order: when they change, the pill follows the active tab to its new place.
 *
 *   const indicator = useTabIndicator(value, options.map((option) => option.value));
 */
export function useTabIndicator(activeKey: string, keys: readonly string[]): TabIndicator {
  const reducedMotion = useReducedMotion();
  const translateX = useRef(new Animated.Value(0)).current;
  const { slots, onTabLayout } = useTabSlots(keys);
  const [isPlaced, setPlaced] = useState(false);
  const slot = slots[activeKey];
  const target = slot?.x;

  useEffect(() => {
    if (target === undefined) return undefined;
    if (!isPlaced || reducedMotion) {
      translateX.setValue(target);
      setPlaced(true);
      return undefined;
    }
    const slide = Animated.timing(translateX, {
      toValue: target,
      duration: motionMs.base,
      easing: EASE,
      useNativeDriver: NATIVE_DRIVER,
    });
    slide.start();
    return () => slide.stop();
  }, [target, isPlaced, reducedMotion, translateX]);

  return {
    ready: isPlaced && slot !== undefined,
    translateX,
    width: slot?.width ?? 0,
    slots,
    onTabLayout,
  };
}
