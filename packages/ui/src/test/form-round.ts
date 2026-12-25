import type { screen } from "./render";

type Element = NonNullable<ReturnType<typeof screen.queryByTestId>>;

/**
 * The form (`FormArea`) that a box is in: a phone shows its foot above the keyboard while the box is typed
 * in, so its button belongs inside. Fails for a box in none.
 *
 *   expect(within(formRound(screen.getByTestId("note"))).getByText("Save")).toBeOnTheScreen();
 */
export function formRound(box: Element): Element {
  // A form listens for its boxes' focus. So does a box's own frame, which can be pressed, and the page.
  for (let at = box.parent; at && at.type !== "RCTScrollView"; at = at.parent)
    if (at.type === "View" && at.props.onFocus && !at.props.onClick) return at;
  throw new Error("This box is in no FormArea");
}
