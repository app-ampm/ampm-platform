/** Somebody who hasn't touched the phone for this long isn't using the app, however long it stays open. */
const UNTOUCHED_MS = 15 * 60_000;

let lastTouch = Date.now();

/**
 * Notes that somebody is using the app: the root of the app calls it at every touch.
 *
 *   <View onTouchStart={noteTouch}>
 */
export const noteTouch = (): void => {
  lastTouch = Date.now();
};

/** Whether somebody is using the app, so that what it asks counts as use (D-415). */
export const isAttended = (): boolean => Date.now() - lastTouch < UNTOUCHED_MS;
