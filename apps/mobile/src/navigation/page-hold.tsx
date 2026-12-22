import { usePreventRemove } from "expo-router";

import type { PageHoldProps } from "@ampm/ui";

/**
 * Keeps a page in the browser while a form over it has changes in it: Back asks about the form instead
 * of leaving, and the browser itself asks before it closes the tab or loads it again. The web stack
 * gives it to every sheet through `PageHoldContext`. A phone needs none: a sheet there covers the page
 * and takes the Back button.
 *
 *   <PageHoldContext value={PageHold}>{screen}</PageHoldContext>
 */
export function PageHold({ isHeld, onBack }: PageHoldProps) {
  usePreventRemove(isHeld, onBack);
  return null;
}
