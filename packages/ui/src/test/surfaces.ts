import { colors, scopeReady, surfaceScopes, type Hex } from "@ampm/tokens";
import { registerCSS, setupAllComponents } from "react-native-css-interop/test";

const channels = (hex: Hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const rgb = (hex: Hex) => `rgb(${channels(hex).join(", ")})`;

const rule = (selector: string, values: Readonly<Record<string, string>>) =>
  `${selector} { ${Object.entries(values)
    .map(([name, value]) => `${name}: ${value}`)
    .join("; ")} }`;

/** A surface as `pnpm tokens:build` writes it: a class that only re-points the colour variables. */
const surface = (selector: string, values: Readonly<Record<string, Hex>>) =>
  rule(
    selector,
    Object.fromEntries(
      Object.entries(values).map(([name, hex]) => [`--color-${name}`, channels(hex).join(" ")]),
    ),
  );

/** Every surface and colour of the tokens, for the fills and the words a test asks about. */
const SURFACES = [
  surface(
    ":root",
    Object.fromEntries(Object.entries(colors).map(([name, token]) => [name, token.dark])),
  ),
  ...Object.entries(surfaceScopes).map(([name, values]) => surface(`.${name}`, values)),
  ...Object.entries(scopeReady).map(([name, values]) => rule(`.${name}`, values)),
  ...Object.keys(colors).flatMap((name) => [
    `.bg-${name} { background-color: rgb(var(--color-${name})) }`,
    `.text-${name} { color: rgb(var(--color-${name})) }`,
  ]),
].join("\n");

export const MIDNIGHT = rgb(colors.surface.dark);
export const NIGHT_CARD = rgb(colors["surface-elevated"].dark);
export const PEARL = rgb(colors.primary.dark);
export const GOLD = rgb(colors.brand.dark);
export const PEACOCK = rgb(colors.highlight.dark);
export const DEEP_PEACOCK = rgb(colors["highlight-deep"].dark);

/**
 * Runs NativeWind's own code in this test file, where the others read class names: for how it treats a
 * surface that comes and goes. A view that names none at first (`on-paper`, `on-peacock`…) and then does
 * is thrown away and made again, so VoiceOver loses its place on it. In a development build NativeWind
 * prints a warning about it with every prop, which stops on a red screen; a test would run out of memory
 * on it, so this one runs as a store build does. Undone by `jest.restoreAllMocks()`.
 */
export function drawSurfaces(): void {
  // Registering React Native's components reads a few that it calls deprecated.
  jest.spyOn(console, "warn").mockImplementation(() => undefined);
  jest.replaceProperty(process.env, "NODE_ENV", "production");
  setupAllComponents();
  registerCSS(SURFACES);
}
