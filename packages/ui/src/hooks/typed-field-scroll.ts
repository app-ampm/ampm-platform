/*
 * How far a scrolling page goes so what is being typed in shows above the phone's keyboard. Sums only: the
 * hook that measures and scrolls is `useTypedFieldInView`.
 */

/** A box in a scrolling list: how far down the content it starts, and how tall it is. */
export interface Box {
  readonly y: number;
  readonly height: number;
}

/** A form in it, its button at its foot. */
export interface FormBox extends Box {
  /** Where it cannot show whole it shows from its top: there is something in it to read while typing. */
  readonly showsFromTop: boolean;
}

/** How far the list is scrolled, and how much of it shows. */
export interface View {
  readonly offset: number;
  readonly viewport: number;
  /** How much of that something hides at the top: the strip behind the phone's clock. */
  readonly above?: number;
}

/** The box being typed in, and the form it is in, when it is in one. */
export interface Typing {
  readonly field: Box;
  readonly form: FormBox | null;
}

/** Kept clear between the box and the fold, so its edge shows. */
const CLEAR = 16;

/** Less of a box than this past the fold is only the space under its last line: that line still shows. */
const UNDER_LAST_LINE = 16;

/** The words over a box, and the space between them and it. */
const LABEL = 28;

/** A box of one line, or the last line of a longer one with the space round it. */
const LINE = 50;

/** How far past the fold a box reaches; nothing, or less, when it shows to its foot. */
const pastFold = (box: Box, { offset, viewport }: View): number =>
  box.y + box.height - (offset + viewport);

/**
 * How far to scroll so a box below the fold shows whole, or from its top when it is taller than the
 * room; null when it shows already, or before the list is measured. The scroll view itself stops at the
 * end of its content.
 */
export function scrollToReveal(box: Box, view: View): number | null {
  if (view.viewport <= 0) return null;
  const top = view.offset + (view.above ?? 0);
  const down = Math.min(pastFold(box, view) + CLEAR, box.y - CLEAR - top);
  return down > 0 ? view.offset + down : null;
}

/**
 * How far to scroll after the content changed, so a box that showed to its last line still does: whoever
 * writes at its end sees the line they are on. Null for a box that went on out of view already, as it does
 * for someone writing higher up in a long one.
 */
export function scrollToFollow(box: Box, before: Box | null, view: View): number | null {
  const wasShown = before !== null && pastFold(before, view) < UNDER_LAST_LINE;
  const down = pastFold(box, view) + CLEAR;
  return wasShown && down > 0 ? view.offset + down : null;
}

/** The further of two scrolls down, either of which may not be needed. */
const further = (one: number | null, other: number | null): number | null =>
  one === null || other === null ? (one ?? other) : Math.max(one, other);

/**
 * How far to scroll so the form's button shows with what is `from` there down to it. Nowhere when the two are
 * too far apart for the room: the button would hide the box.
 */
function scrollToButton(from: number, form: FormBox, view: View): number | null {
  if (form.showsFromTop) return scrollToReveal(form, view);
  const rest = { y: from, height: form.y + form.height - from };
  const hasRoom = rest.height + 2 * CLEAR <= view.viewport - (view.above ?? 0);
  return hasRoom ? scrollToReveal(rest, view) : null;
}

/** How far to scroll so the box being typed in shows, and its form's button with it where there is room. */
export const scrollToShow = ({ field, form }: Typing, view: View): number | null =>
  further(
    scrollToReveal(field, view),
    form && scrollToButton(Math.max(form.y, field.y - LABEL), form, view),
  );

/**
 * The same after the content changed: another line in the box, say, or one under it, pushes the button down.
 * A box longer than the room gives way at its top, its last line staying with the button.
 */
export function scrollToKeep(now: Typing, before: Typing | null, view: View): number | null {
  const { field, form } = now;
  const showed = Boolean(before?.form && pastFold(before.form, view) < UNDER_LAST_LINE);
  const lastLine = field.y + Math.max(field.height - LINE, 0);
  return further(
    scrollToFollow(field, before?.field ?? null, view),
    showed && form ? scrollToButton(lastLine, form, view) : null,
  );
}
