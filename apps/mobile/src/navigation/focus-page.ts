/** How long a page may take to say what it is; whoever still waits then has long begun to use it. */
const MOST_MS = 5000;

const isShown = (element: Element): boolean => element.checkVisibility();

function focusOn(element: HTMLElement): void {
  if (element.tabIndex < 0) element.tabIndex = -1;
  // The page stays where it is: it opens at its top, or where Back finds it.
  element.focus({ preventScroll: true });
}

/**
 * Puts the browser's focus on a page: where it was left, or on the page's title as soon as there is one. It gives way to
 * whoever puts it somewhere else meanwhile, the page itself or the person, and to an open sheet. Answers how to stop
 * waiting.
 */
export function focusPage(page: unknown, leftAt: unknown): (() => void) | undefined {
  if (!(page instanceof HTMLElement)) return undefined;
  if (leftAt instanceof HTMLElement && page.contains(leftAt) && isShown(leftAt)) {
    focusOn(leftAt);
    return undefined;
  }
  const before = document.activeElement;
  const isDone = (): boolean => {
    const now = document.activeElement;
    if (now !== before && now !== document.body) return true;
    if (document.querySelector('[aria-modal="true"]')) return false;
    const title = [...page.querySelectorAll<HTMLElement>("h1")].find(isShown);
    if (title) focusOn(title);
    return title !== undefined;
  };
  if (isDone()) return undefined;
  const changes = new MutationObserver(() => {
    if (isDone()) stop();
  });
  const stop = (): void => {
    changes.disconnect();
    clearTimeout(limit);
  };
  const limit = setTimeout(stop, MOST_MS);
  changes.observe(page, { childList: true, subtree: true });
  return stop;
}
