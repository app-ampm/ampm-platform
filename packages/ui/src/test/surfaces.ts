import { registerCSS, setupAllComponents } from "react-native-css-interop/test";

/** Two of the surfaces, cut down to the one colour a test asks about. */
const SURFACES = `
  .on-paper { --surface: 241 235 221 }
  .on-peacock { --surface: 11 95 99 }
  .bg-surface { background-color: rgb(var(--surface)) }
`;

export const DEEP_PEACOCK = "rgb(11, 95, 99)";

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
