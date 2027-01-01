import { ownLine } from "@ampm/tokens";
import {
  PixelRatio,
  StyleSheet,
  Text as NativeText,
  type TextProps,
  type TextStyle,
} from "react-native";

import { withClasses } from "../../lib/with-classes";

const numberOr = (fallback: number, ...values: readonly TextStyle["paddingTop"][]): number =>
  values.find((value) => typeof value === "number") ?? fallback;

/**
 * What puts a headline back where the design has it. A line tighter than its face's own is taken off the top by iOS, and
 * the heads of f, d and h with it ("Two functions" at 60 on a 60 line); a browser and Android take half of it off each
 * side. So the words get that half as room above, and give it back below: the block stays as high as its lines.
 */
export function roomForLetters(style: TextStyle, scale: number): TextStyle | undefined {
  const { fontFamily, fontSize, lineHeight } = style;
  const own = fontFamily ? ownLine[fontFamily] : undefined;
  if (!own || !fontSize || !lineHeight) return undefined;
  const room = ((own * fontSize - lineHeight) / 2) * scale;
  if (room <= 0) return undefined;
  return {
    paddingTop: numberOr(0, style.paddingTop, style.paddingVertical, style.padding) + room,
    marginBottom: numberOr(0, style.marginBottom, style.marginVertical, style.margin) - room,
  };
}

function SetTextPlain({ style, maxFontSizeMultiplier, ...rest }: TextProps) {
  const scale = Math.min(PixelRatio.getFontScale(), maxFontSizeMultiplier ?? Infinity);
  const room = roomForLetters(StyleSheet.flatten(style) ?? {}, scale);
  return (
    <NativeText
      {...(maxFontSizeMultiplier ? { maxFontSizeMultiplier } : {})}
      style={room ? [style, room] : style}
      {...rest}
    />
  );
}

/**
 * React Native's Text on an iPhone or iPad, its headlines whole. Its classes are its style by the time it is drawn, so it
 * knows the size and the line they ask for. Internal to `Text`.
 */
export const SetText = withClasses(SetTextPlain);
