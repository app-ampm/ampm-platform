import type { TextStyle } from "react-native";

import { halfMissing, withLetterRoom } from "./with-letter-room";

const numberOr = (fallback: number, ...values: readonly TextStyle["paddingTop"][]): number =>
  values.find((value) => typeof value === "number") ?? fallback;

/**
 * What puts a headline back where the design has it. A line tighter than its face's own is taken off the top by iOS, and
 * the heads of f, d and h with it ("Two functions" at 60 on a 60 line); a browser and Android take half of it off each
 * side. So the words get that half as room above, and give it back below: the block stays as high as its lines.
 */
export function roomForLetters(style: TextStyle, scale: number): TextStyle | undefined {
  const room = halfMissing(style, scale);
  if (room === 0) return undefined;
  return {
    paddingTop: numberOr(0, style.paddingTop, style.paddingVertical, style.padding) + room,
    marginBottom: numberOr(0, style.marginBottom, style.marginVertical, style.margin) - room,
  };
}

/** React Native's Text on an iPhone or iPad, its headlines whole. Internal to `Text`. */
export const SetText = withLetterRoom(roomForLetters);
