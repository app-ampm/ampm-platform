import { Platform } from "react-native";

import { createErrorReporter } from "@ampm/api-client";

import { env } from "./env";

const PLATFORMS = { ios: "ios", android: "android" } as const;

/** The path of the page open in the browser; a phone has none. */
const currentPath = (): string | undefined =>
  Platform.OS === "web" ? globalThis.location?.pathname : undefined;

/** Tells AMPM's API of the app's own errors, for the error tracker (D-254). */
export const errorReporter = createErrorReporter({
  baseUrl: env.EXPO_PUBLIC_API_URL,
  source: "app",
  platform: Platform.OS === "ios" || Platform.OS === "android" ? PLATFORMS[Platform.OS] : "web",
  path: currentPath,
});
