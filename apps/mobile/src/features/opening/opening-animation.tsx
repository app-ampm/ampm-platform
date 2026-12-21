import { useEffect, useEffectEvent, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import { logoColors } from "@ampm/tokens";

import { AM, LOGO, PM, ringPart, star } from "./logo";
import {
  doorAt,
  lettersAt,
  lineAt,
  OPENING_SCALE,
  quarterAt,
  QUARTERS,
  SPLASH_STAR,
  SPLASH_WIDTH,
  starAt,
  type Quarter,
  type Timeline,
} from "./timeline";

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The logo's own width with a little air, as a drawing area centred on the line. */
const LOGO_UNITS = 480;
const LOGO_WIDTH = LOGO_UNITS * OPENING_SCALE;

type Half = "am" | "pm";

const LETTERS: Record<Half, readonly string[]> = {
  am: [AM.a, AM.m],
  pm: [PM.p, PM.echo, PM.m],
};

interface PartProps {
  readonly clock: SharedValue<number>;
  readonly line: Timeline;
}

/** The logo's gold. Every drawing defines it again: an SVG can't use another's gradient. */
function Gold({ id }: { readonly id: string }) {
  const [x1, y1] = logoColors.goldFrom;
  const [x2, y2] = logoColors.goldTo;
  return (
    <Defs>
      <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}>
        {logoColors.gold.map(([offset, colour]) => (
          <Stop key={colour} offset={offset} stopColor={colour} />
        ))}
      </LinearGradient>
    </Defs>
  );
}

function RingQuarter({
  clock,
  line,
  quarter,
  fill,
}: PartProps & { quarter: Quarter; fill: string }) {
  const animatedProps = useAnimatedProps(() => ({
    d: ringPart(quarter.piece, quarter.from, quarterAt(clock.get(), line, quarter)),
  }));
  return <AnimatedPath animatedProps={animatedProps} fill={fill} />;
}

/** The ring's half and the line, over the door's whole height so that the line can reach both ends. */
function RingAndLine({ clock, line, half, height }: PartProps & { half: Half; height: number }) {
  const units = height / OPENING_SCALE;
  const lineProps = useAnimatedProps(() => {
    const { top, bottom, opacity } = lineAt(clock.get(), line, height);
    const w = LOGO.line / 2;
    return { d: `M${-w} ${top}H${w}V${bottom}H${-w}Z`, fillOpacity: opacity };
  });
  const fill = `url(#ring-${half})`;
  return (
    <Svg
      width={LOGO_WIDTH}
      height={height}
      viewBox={`${-LOGO_UNITS / 2} ${-units / 2} ${LOGO_UNITS} ${units}`}
    >
      <Gold id={`ring-${half}`} />
      {QUARTERS[half].map((quarter) => (
        <RingQuarter key={quarter.piece} clock={clock} line={line} quarter={quarter} fill={fill} />
      ))}
      <AnimatedPath animatedProps={lineProps} fill={fill} />
    </Svg>
  );
}

/** AM or PM, sliding out from behind the line: the door cuts off what hasn't passed it yet. */
function Letters({ clock, line, half }: PartProps & { half: Half }) {
  const style = useAnimatedStyle(() => {
    const { behind, opacity } = lettersAt(clock.get(), line);
    return { opacity, transform: [{ translateX: half === "am" ? behind : -behind }] };
  });
  return (
    // Absolute: over the ring, in the same drawing area.
    <Animated.View style={[StyleSheet.absoluteFill, styles.centred, style]}>
      <Svg
        width={LOGO_WIDTH}
        height={LOGO_WIDTH}
        viewBox={`${-LOGO_UNITS / 2} ${-LOGO_UNITS / 2} ${LOGO_UNITS} ${LOGO_UNITS}`}
      >
        <Gold id={`letters-${half}`} />
        {LETTERS[half].map((d) => (
          <Path key={d} d={d} fill={`url(#letters-${half})`} />
        ))}
      </Svg>
    </Animated.View>
  );
}

/** Half the screen with half the logo, cut along the line. The two of them hide the app until they part. */
function Door({ clock, line, half }: PartProps & { half: Half }) {
  const { width, height } = useWindowDimensions();
  // Whole points, so the two edges meet without a gap on a screen an odd number wide.
  const seam = Math.round(width / 2);
  const doorWidth = half === "am" ? seam : width - seam;
  const style = useAnimatedStyle(() => {
    const slid = doorAt(clock.get(), line) * (doorWidth + 2);
    return { transform: [{ translateX: half === "am" ? -slid : slid }] };
  });
  const place = half === "am" ? { left: 0 } : { right: 0 };
  // The logo's middle is the line, which is this door's inner edge.
  const inside = half === "am" ? { right: -LOGO_WIDTH / 2 } : { left: -LOGO_WIDTH / 2 };
  return (
    <Animated.View style={[styles.door, place, { width: doorWidth }, style]}>
      <View style={[styles.logo, inside, { height }]}>
        <RingAndLine clock={clock} line={line} half={half} height={height} />
        <Letters clock={clock} line={line} half={half} />
      </View>
    </Animated.View>
  );
}

const STAR_PATH = star(OPENING_SCALE * SPLASH_STAR);

/** The star on its own, over both doors: first the splash screen's picture, last the light between them. */
function Star({ clock, line }: PartProps) {
  const style = useAnimatedStyle(() => {
    const now = starAt(clock.get(), line);
    // Drawn at the splash's size, so it is sharpest where it is largest.
    return {
      opacity: now.opacity,
      transform: [{ translateY: now.y }, { scale: now.scale / SPLASH_STAR }],
    };
  });
  const half = SPLASH_WIDTH / 2;
  return (
    // Absolute: in the middle of the screen, where the splash screen has it.
    <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
      <Animated.View style={style}>
        <Svg
          width={SPLASH_WIDTH}
          height={SPLASH_WIDTH}
          viewBox={`${-half} ${-half} ${SPLASH_WIDTH} ${SPLASH_WIDTH}`}
        >
          <Path d={STAR_PATH} fill={logoColors.star} />
        </Svg>
      </Animated.View>
    </View>
  );
}

export interface OpeningAnimationProps {
  readonly line: Timeline;
  /** Called once the doors have left the screen: take the animation away. */
  readonly onDone: () => void;
}

/** The one clock, in milliseconds. It starts by itself; `skip` goes straight to the doors opening. */
function useOpeningClock({ line, onDone }: OpeningAnimationProps) {
  const clock = useSharedValue(0);
  const [skipped, setSkipped] = useState(false);
  const [opens, end] = line.open;

  const run = useEffectEvent((from: number) => {
    clock.set(from);
    clock.set(
      withTiming(end, { duration: end - from, easing: Easing.linear }, (finished) => {
        if (finished) scheduleOnRN(onDone);
      }),
    );
  });
  useEffect(() => run(0), []);
  useEffect(() => {
    if (skipped && clock.get() < opens) run(opens);
  }, [skipped, clock, opens]);

  return { clock, skip: () => setSkipped(true) };
}

/**
 * AMPM's opening: a star rises, the line drops from it, the ring goes round once like a clock, AM and PM
 * slide out from either side of the line, and the two halves part like doors onto the app. One clock runs
 * on the UI thread and every part reads its place from it (timeline.ts), so a busy start doesn't make it
 * stutter. A tap goes straight to the doors opening.
 */
export function OpeningAnimation({ line, onDone }: OpeningAnimationProps) {
  const { clock, skip } = useOpeningClock({ line, onDone });
  return (
    // Absolute: over the app, which is loading underneath. Hidden from screen readers, who hear the app.
    <Pressable
      className="absolute inset-0 overflow-hidden"
      testID="opening"
      onPress={skip}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Door clock={clock} line={line} half="am" />
      <Door clock={clock} line={line} half="pm" />
      <Star clock={clock} line={line} />
    </Pressable>
  );
}

// NativeWind's classes don't reach Reanimated's views, so theirs are here.
const styles = StyleSheet.create({
  centred: { alignItems: "center", justifyContent: "center" },
  door: {
    position: "absolute",
    top: 0,
    bottom: 0,
    overflow: "hidden",
    backgroundColor: logoColors.ink,
  },
  logo: { position: "absolute", top: 0, width: LOGO_WIDTH },
});
