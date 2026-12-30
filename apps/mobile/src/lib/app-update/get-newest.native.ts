import * as Updates from "expo-updates";

/**
 * Gets the newest app over the air (D-348) and opens it. False where there is none for this build, or none can be had
 * now: then the store has it.
 */
export async function getNewestApp(): Promise<boolean> {
  try {
    const { isAvailable } = await Updates.checkForUpdateAsync();
    if (!isAvailable) return false;
    await Updates.fetchUpdateAsync();
    await Updates.reloadAsync();
    return true;
  } catch {
    return false;
  }
}
