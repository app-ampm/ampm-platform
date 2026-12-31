import { Platform } from "react-native";

/** Between the widest phone, 480 or so across its short side, and the smallest tablet, 600 less the system's bars. */
const TABLET_FROM = 540;

export interface WindowSize {
  readonly width: number;
  readonly height: number;
}

/**
 * Whether the app runs on a phone, by the short side of its window: turned sideways a phone is as wide as a small
 * tablet, and only its short side tells them apart. An iPad is never one, however small its window. Nor is a
 * browser, where a page follows the window's width alone.
 *
 *   const isPhone = isPhoneWindow(useWindowDimensions());
 */
export function isPhoneWindow({ width, height }: WindowSize): boolean {
  if (Platform.OS === "web" || (Platform.OS === "ios" && Platform.isPad)) return false;
  return Math.min(width, height) < TABLET_FROM;
}
