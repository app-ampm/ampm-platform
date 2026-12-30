import * as Updates from "expo-updates";

import type { NewestApp } from "./app-update";

/**
 * Gets the newest app over the air (D-348) and opens it. Where there is none for this build, the store has it; without a
 * signal nobody knows, and asking again may help.
 */
export async function getNewestApp(): Promise<NewestApp> {
  try {
    const { isAvailable } = await Updates.checkForUpdateAsync();
    if (!isAvailable) return "none";
    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
    return "coming";
  } catch {
    return "no_answer";
  }
}
