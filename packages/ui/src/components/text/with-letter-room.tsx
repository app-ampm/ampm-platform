import { ownLine } from "@ampm/tokens";
import {
  PixelRatio,
  StyleSheet,
  Text as NativeText,
  type TextProps,
  type TextStyle,
} from "react-native";

import { withClasses } from "../../lib/with-classes";

/** What a phone adds to a headline's own style, so that its letters are drawn whole. */
export type LetterRoom = (style: TextStyle, scale: number) => TextStyle | undefined;

/** Half of what a headline's line lacks of its face's own, the reader's letter size counted in; 0 where none is missing. */
export function halfMissing(
  { fontFamily, fontSize, lineHeight }: TextStyle,
  scale: number,
): number {
  const own = fontFamily ? ownLine[fontFamily] : undefined;
  if (!own || !fontSize || !lineHeight) return 0;
  return Math.max(0, ((own * fontSize - lineHeight) / 2) * scale);
}

/**
 * React Native's Text with room for the letters of a tight headline. Its classes are its style by the time it is drawn,
 * so it knows the size and the line they ask for. Internal to `Text`: `set-text.ios.tsx`, `set-text.android.tsx`.
 *
 *   export const SetText = withLetterRoom(roomForLetters);
 */
export function withLetterRoom(roomFor: LetterRoom) {
  function SetTextPlain({ style, maxFontSizeMultiplier, ...rest }: TextProps) {
    const scale = Math.min(PixelRatio.getFontScale(), maxFontSizeMultiplier ?? Infinity);
    const room = roomFor(StyleSheet.flatten(style) ?? {}, scale);
    return (
      <NativeText
        {...(maxFontSizeMultiplier ? { maxFontSizeMultiplier } : {})}
        style={room ? [style, room] : style}
        {...rest}
      />
    );
  }
  return withClasses(SetTextPlain);
}
