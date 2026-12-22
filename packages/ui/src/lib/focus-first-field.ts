/**
 * Puts the focus in the first field of a window that has just opened, where a keyboard is at hand
 * (`focus-first-field.web.ts`). A phone's app has none: the keyboard waits for the person to press a box.
 *
 * @example
 * <Modal ref={dialog} onShow={() => focusFirstField(dialog.current)}>…</Modal>
 */
export function focusFirstField(_opened: unknown): void {}
