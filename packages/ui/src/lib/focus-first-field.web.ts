/** What this library draws for a field: a box to type in, a choice, or a button that opens the choices. */
const FIELDS = [
  "input",
  "textarea",
  '[role="radio"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="button"][aria-expanded]',
].join(",");

const isOpenToUse = (field: Element): boolean =>
  !field.matches(':disabled, [aria-disabled="true"], [readonly]');

/** A computer's mouse or pad. A finger means a keyboard on the screen, which would cover the form. */
const hasPointer = (): boolean => window.matchMedia("(pointer: fine)").matches;

/**
 * Puts the focus in the first field of a window that has just opened, so whoever pressed "Add a note"
 * can type it, on a computer only. The first field of any kind: one that chooses is not jumped over for
 * the box after it. A window without a field, or whose focus is already in one, is left as it is.
 */
export function focusFirstField(opened: unknown): void {
  if (!(opened instanceof HTMLElement) || !hasPointer()) return;
  if (document.activeElement?.matches(FIELDS) && opened.contains(document.activeElement)) return;
  const first = [...opened.querySelectorAll<HTMLElement>(FIELDS)].find(isOpenToUse);
  first?.focus();
}
