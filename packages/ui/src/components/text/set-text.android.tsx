import type { TextStyle } from "react-native";

import { halfMissing, withLetterRoom } from "./with-letter-room";

/**
 * Android cuts what a text draws outside its own box. A line tighter than its face's own loses half of what it lacks at
 * each side, and below that is the feet of g and y ("Seven things need your yes"). React Native draws them whole once
 * the text may reach over its box; the block stays as high as its lines.
 */
export function roomUnderLetters(style: TextStyle, scale: number): TextStyle | undefined {
  return halfMissing(style, scale) > 0 ? { overflow: "visible" } : undefined;
}

/** React Native's Text on Android, its headlines whole. Internal to `Text`. */
export const SetText = withLetterRoom(roomUnderLetters);
