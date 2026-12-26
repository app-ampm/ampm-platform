/** A page kept open because something on it is not saved (`useUnsavedPage`). */
export interface HeldPage {
  /** Asks, on the page, whether to leave it, and goes on with `leave` if so. */
  readonly ask: (leave: () => void) => void;
  /** Lets the page go without asking. */
  readonly letGo: () => void;
}

/** The held pages of the app, the last one held at the end. */
const heldPages: HeldPage[] = [];

/** Notes a page as held until the function it returns is called. */
export function holdPage(page: HeldPage): () => void {
  heldPages.push(page);
  return () => {
    heldPages.splice(heldPages.indexOf(page), 1);
  };
}

/**
 * Has the page that was held last ask before `leave`: a sign-out would lose what is on it, whichever
 * page it was pressed on. `false` when no page is held, and nobody was asked.
 */
export function askHeldPage(leave: () => void): boolean {
  const page = heldPages.at(-1);
  page?.ask(leave);
  return page !== undefined;
}

/** Whether a page is held: something on it isn't saved. */
export const isPageHeld = (): boolean => heldPages.length > 0;

/** Lets every held page go: whoever leaves for sign-in has been asked, or their session has ended. */
export function letGoOfHeldPages(): void {
  for (const page of [...heldPages]) page.letGo();
}
