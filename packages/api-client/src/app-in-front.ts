import { focusManager } from "@tanstack/react-query";

/**
 * Has the pages on screen read again what is more than half a minute old each time the app comes to the front. A
 * browser says so by itself; a phone's app is told here how to hear it, once, as it starts (D-464). While the app is
 * away nothing is asked now and then either.
 *
 * @example
 * watchAppInFront((tell) => AppState.addEventListener("change", (state) => tell(state === "active")).remove);
 */
export function watchAppInFront(listen: (tell: (isInFront: boolean) => void) => () => void): void {
  focusManager.setEventListener((tell) => listen(tell));
}
