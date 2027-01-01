import {
  CormorantGaramond_500Medium,
  CormorantGaramond_600SemiBold,
} from "@expo-google-fonts/cormorant-garamond";
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from "@expo-google-fonts/manrope";
import { TiroDevanagariHindi_400Regular } from "@expo-google-fonts/tiro-devanagari-hindi";
import { useFonts } from "expo-font";

import { fontFaces } from "@ampm/tokens";

/** Dusk's faces as the tokens name them (packages/tokens/src/typography.ts), loaded under exactly those names. */
const FONTS = {
  [fontFaces.display]: CormorantGaramond_500Medium,
  [fontFaces.displaySemibold]: CormorantGaramond_600SemiBold,
  // The letters a family types, 40 KB in place of the whole face's 400: a phone loads one file for a face.
  [fontFaces.displayItalic]: require("../../public/fonts/cormorant-garamond-italic.ttf"),
  [fontFaces.sans]: Manrope_400Regular,
  [fontFaces.sansMedium]: Manrope_500Medium,
  [fontFaces.sansSemibold]: Manrope_600SemiBold,
  [fontFaces.sansBold]: Manrope_700Bold,
  [fontFaces.sansExtrabold]: Manrope_800ExtraBold,
  [fontFaces.devanagari]: TiroDevanagariHindi_400Regular,
};

/**
 * Whether the app may draw its first screen: its typefaces are here, or can't be had and the device's own stand in.
 *
 *   const hasFonts = useAppFonts();
 */
export function useAppFonts(): boolean {
  const [isLoaded, error] = useFonts(FONTS);
  return isLoaded || error !== null;
}
