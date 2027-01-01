/*
 * @ampm/tokens: the only place theme values exist. Plain data, no framework. The values are the
 * Dusk design system (docs/design/dusk.md).
 * `pnpm tokens:build` (scripts/build.ts) turns these files into dist/tailwind.preset.cjs (the preset
 * the Expo app uses with NativeWind), dist/tailwind.preset.web.cjs (the Next.js site's preset) and
 * dist/tokens.css (the CSS variables).
 */

export { colors, surfaceScopes, scopeReady } from "./colors";
export type { Hex, ColorToken, ColorName, SurfaceScope, SurfaceScopeName } from "./colors";
export { contrastPairs, textColors, surfaceColors, MIN_TEXT_CONTRAST } from "./contrast-pairs";
export type { ContrastPair } from "./contrast-pairs";
export { spacing, spacingPx, sizes, flexShares } from "./spacing";
export { borderWidth, radii } from "./radii";
export {
  fontFaces,
  fontFamily,
  fontSize,
  fontWeight,
  letterSpacing,
  ownLine,
  webFontVariables,
  webScriptFallback,
} from "./typography";
export { shadows } from "./shadows";
export { opacity } from "./opacity";
export { duration, easing, motionMs, motionBezier } from "./motion";
export { breakpoints } from "./breakpoints";
export type { Breakpoint } from "./breakpoints";
export { layers } from "./layers";
export { logoColors } from "./logo";
