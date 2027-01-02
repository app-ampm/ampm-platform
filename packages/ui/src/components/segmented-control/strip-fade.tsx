import { useId } from "react";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { colors } from "@ampm/tokens";

import { STRETCHED_BOX, STRETCHED_SIDE } from "../../lib/stretched-drawing";
import type { StripEdges } from "./use-scroll-strip";

/** A strip of words or chips lies on the page's own ground. */
const GROUND = colors.surface.dark;

/**
 * Where a strip runs out of its place: its words fade into the page before the arrow, so that half a word reads as more
 * to come. Drawn 100 by 100 and stretched, as `PhotoFade` is. Internal to the strips' arrows.
 */
export function StripFade({ side }: { readonly side: keyof StripEdges }) {
  const id = `strip${useId().replace(/\W/g, "")}`;
  const [from, to] = side === "end" ? [0, 1] : [1, 0];
  return (
    <View className="w-8" pointerEvents="none">
      <Svg width="100%" height="100%" viewBox={STRETCHED_BOX} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1={0} y1={0} x2={1} y2={0}>
            <Stop offset={0} stopColor={GROUND} stopOpacity={from} />
            <Stop offset={1} stopColor={GROUND} stopOpacity={to} />
          </LinearGradient>
        </Defs>
        <Rect width={STRETCHED_SIDE} height={STRETCHED_SIDE} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
