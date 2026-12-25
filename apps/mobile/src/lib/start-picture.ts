/*
 * The picture a browser shows from its first moment until the app has a page to show (`start-picture.web.ts`). The
 * phone apps have the splash screen for that, so nothing happens here.
 */

/** Keeps the picture for as long as the caller is on screen. */
export function useStartPictureStays(): void {}

/** Lets the picture go once the app has started, as soon as nobody keeps it. */
export function useStartPictureGoes(_hasStarted: boolean): void {}
