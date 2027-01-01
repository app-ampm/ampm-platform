import { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { colors } from "@ampm/tokens";

import { PHOTO_FADES, SIDE_FADE, type FadeStop, type PhotoFadeName } from "../../lib/photo-fades";
import { STRETCHED_BOX, STRETCHED_SIDE } from "../../lib/stretched-drawing";

/** Every fade ends in the page's own ground. */
const GROUND = colors.surface.dark;

interface GradientProps {
  readonly id: string;
  readonly stops: readonly FadeStop[];
  /** From the foot up, or from the left across. */
  readonly runs: "up" | "across";
}

function Gradient({ id, stops, runs }: GradientProps) {
  const line = runs === "up" ? { x1: 0, y1: 1, x2: 0, y2: 0 } : { x1: 0, y1: 0, x2: 1, y2: 0 };
  return (
    <LinearGradient id={id} {...line}>
      {stops.map(([at, dark]) => (
        <Stop key={at} offset={at} stopColor={GROUND} stopOpacity={dark} />
      ))}
    </LinearGradient>
  );
}

export interface PhotoFadeProps {
  readonly name: PhotoFadeName;
  /** Darker at the left as well, under a long title at a desk. */
  readonly side?: boolean | undefined;
}

/**
 * The fade over a photograph. It fills the picture it is laid on, and takes no presses.
 *
 * It is drawn 100 by 100 and stretched: an iPhone works out a shape's size once, so one of "100%" stayed as tall as the
 * picture was while the page loaded, and the words under it stood on the bare photograph. Not one by one either: Safari
 * paints a page in pieces of 1,024 points and leaves so small a drawing out of the later ones, which showed as a bright
 * strip down the right of a wide iPad.
 */
export function PhotoFade({ name, side = false }: PhotoFadeProps) {
  // An id may hold letters and digits only: iOS and Android read it out of `url(#…)`.
  const id = `fade${useId().replace(/\W/g, "")}`;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden testID="photo-fade">
      <Svg width="100%" height="100%" viewBox={STRETCHED_BOX} preserveAspectRatio="none">
        <Defs>
          <Gradient id={id} stops={PHOTO_FADES[name]} runs="up" />
          {side ? <Gradient id={`${id}side`} stops={SIDE_FADE} runs="across" /> : null}
        </Defs>
        <Rect width={STRETCHED_SIDE} height={STRETCHED_SIDE} fill={`url(#${id})`} />
        {side ? (
          <Rect width={STRETCHED_SIDE} height={STRETCHED_SIDE} fill={`url(#${id}side)`} />
        ) : null}
      </Svg>
    </View>
  );
}
