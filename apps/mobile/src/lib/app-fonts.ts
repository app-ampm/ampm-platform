import { GildaDisplay_400Regular } from "@expo-google-fonts/gilda-display";
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from "@expo-google-fonts/manrope";
import { RozhaOne_400Regular } from "@expo-google-fonts/rozha-one";
import { useFonts } from "expo-font";

import { fontFaces } from "@ampm/tokens";

/** Festival Night's faces as the tokens name them (packages/tokens/src/typography.ts), loaded under exactly those names. */
const FONTS = {
  [fontFaces.display]: RozhaOne_400Regular,
  [fontFaces.quote]: GildaDisplay_400Regular,
  [fontFaces.sans]: Manrope_400Regular,
  [fontFaces.sansMedium]: Manrope_500Medium,
  [fontFaces.sansSemibold]: Manrope_600SemiBold,
  [fontFaces.sansBold]: Manrope_700Bold,
  [fontFaces.sansExtrabold]: Manrope_800ExtraBold,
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
