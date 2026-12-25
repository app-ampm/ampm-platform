import { useEffect, useRef } from "react";
import { Animated, Easing, Platform, View, type ViewProps } from "react-native";

import { motionBezier, motionMs } from "@ampm/tokens";

import { uiCopy } from "../../copy";
import { useReducedMotion } from "../../hooks/use-reduced-motion";
import { AnimatedView } from "../../lib/animated-view";
import { cn } from "../../lib/cn";
import { garland } from "../../lib/shapes";
import { useGround } from "../../theme/ground";
import { Artwork } from "../artwork";
import { ProgressBar } from "../progress-bar";
import { GarlandString } from "./garland-string";

/** More flowers than this read as a texture, not as a count (docs/design/festival-night.md §4). */
export const MAX_GARLAND_STEPS = 10;

/** The width the geometry is asked for: only the drops matter here, the row spaces itself. */
const ANY_WIDTH = 100;
const NATIVE_DRIVER = Platform.OS !== "web";
/** How far above its place a new flower starts. */
const FALL_FROM = -14;

export interface GarlandProps extends Omit<ViewProps, "children"> {
  readonly steps: number;
  /** How many of them are done; the first ones bloom. */
  readonly done: number;
  /** What is counted, for screen readers ("Your enquiry"); the count follows: "3 of 7 done". */
  readonly label?: string | undefined;
  /** The flowers' width: 30 by default, 26 to 42 on the boards. */
  readonly size?: number | undefined;
  /** How far the middle hangs below the ends. */
  readonly sag?: number | undefined;
  /** What it hangs on: the flowers still to come are dim in that card's own shade. A light page is paper to it. */
  readonly on?: "night" | "paper" | undefined;
  readonly className?: string;
  readonly testID?: string | undefined;
}

interface FlowerProps {
  readonly done: boolean;
  readonly size: number;
  readonly drop: number;
  readonly on: "night" | "paper";
}

/** One marigold. When its step is done while you watch, the flower drops onto the string. */
function Flower({ done, size, drop, on }: FlowerProps) {
  const dim = useGround() === "day" || on === "paper" ? "marigold-dim-light" : "marigold-dim";
  const reducedMotion = useReducedMotion();
  const fall = useRef(new Animated.Value(0)).current;
  const wasDone = useRef(done);
  useEffect(() => {
    const isNew = done && !wasDone.current;
    wasDone.current = done;
    if (!isNew || reducedMotion) return undefined;
    fall.setValue(FALL_FROM);
    const landing = Animated.timing(fall, {
      toValue: 0,
      duration: motionMs.slow,
      easing: Easing.bezier(...motionBezier.standard),
      useNativeDriver: NATIVE_DRIVER,
    });
    landing.start();
    return () => landing.stop();
  }, [done, fall, reducedMotion]);
  return (
    <AnimatedView style={{ marginTop: drop, transform: [{ translateY: fall }] }}>
      <View style={{ width: size, height: size }}>
        <Artwork name={done ? "marigold" : dim} fit="contain" className="h-full w-full" />
      </View>
    </AnimatedView>
  );
}

/**
 * Progress you can count: one marigold for each step on a gold string, the done ones in colour. It
 * takes the width it is given. More than ten steps are a bar.
 *
 *   <Garland steps={5} done={3} label="Your enquiry" />
 *   <Garland steps={7} done={7} on="paper" size={28} />
 */
export function Garland({
  steps,
  done,
  label,
  size = 30,
  sag = 12,
  on = "night",
  className,
  ...rest
}: GarlandProps) {
  const count = uiCopy.garland.count(done, steps);
  const spoken = label ? `${label}, ${count}` : count;
  if (steps > MAX_GARLAND_STEPS) {
    return (
      <ProgressBar value={done / steps} label={spoken} {...(className ? { className } : {})} />
    );
  }
  const { flowers, height } = garland(steps, done, ANY_WIDTH, { size, sag });
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={spoken}
      className={cn("flex-row justify-between", className)}
      style={{ height }}
      {...rest}
    >
      {steps > 1 ? <GarlandString size={size} sag={sag} /> : null}
      {flowers.map((flower, index) => (
        <Flower key={index} done={flower.done} size={size} drop={flower.y} on={on} />
      ))}
    </View>
  );
}
