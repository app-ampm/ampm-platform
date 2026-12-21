import { useState } from "react";

import { act, allByRole, byRole, pressKey, renderOnWeb } from "../../test/web";
import { fakeLayout, reportLayout } from "../../test/web-layout";
import { SegmentedControl } from "./segmented-control";
import type { SegmentedControlOption } from "./segmented-control.types";

const OPTIONS: readonly SegmentedControlOption[] = [
  { value: "waiting", label: "Waiting", badge: 4 },
  { value: "decided", label: "Decided", badge: 11 },
  { value: "archived", label: "Archived", disabled: true },
];

function Harness({ onChange }: { readonly onChange?: (value: string) => void }) {
  const [value, setValue] = useState("waiting");
  return (
    <SegmentedControl
      accessibilityLabel="Approvals"
      options={OPTIONS}
      value={value}
      onChange={(next) => {
        onChange?.(next);
        setValue(next);
      }}
    />
  );
}

function tab(container: HTMLElement, index: number): HTMLElement {
  const found = allByRole(container, "tab")[index];
  if (!found) throw new Error(`no tab ${index}`);
  return found;
}

// Waiting / Decided and the hotel page tabs in the browser: the selection must arrive as
// aria-selected (react-native-web drops accessibilityState) and Space must select as Enter does.
describe("SegmentedControl on the web", () => {
  it("is a named tab list whose selected tab is aria-selected", async () => {
    const { container } = await renderOnWeb(<Harness />);
    expect(byRole(container, "tablist").getAttribute("aria-label")).toBe("Approvals");
    const tabs = allByRole(container, "tab");
    expect(tabs.map((each) => each.getAttribute("aria-label"))).toEqual([
      "Waiting, 4",
      "Decided, 11",
      "Archived",
    ]);
    expect(tabs.map((each) => each.getAttribute("aria-selected"))).toEqual([
      "true",
      "false",
      "false",
    ]);
    expect(tab(container, 2).getAttribute("aria-disabled")).toBe("true");
  });

  it("selects a segment with Space, without scrolling the page", async () => {
    const onChange = jest.fn();
    const { container } = await renderOnWeb(<Harness onChange={onChange} />);
    const space = await pressKey(tab(container, 1), " ");
    expect(space.defaultPrevented).toBe(true);
    expect(onChange).toHaveBeenCalledWith("decided");
    expect(tab(container, 1).getAttribute("aria-selected")).toBe("true");
    expect(tab(container, 0).getAttribute("aria-selected")).toBe("false");
  });

  it("ignores Space on a disabled segment", async () => {
    const onChange = jest.fn();
    const { container } = await renderOnWeb(<Harness onChange={onChange} />);
    await pressKey(tab(container, 2), " ");
    expect(onChange).not.toHaveBeenCalled();
  });
});

// Every element here is 300 wide except the strip's content, 700: more than half of it is hidden.
const isContent = (node: HTMLElement) => node.parentElement?.getAttribute("role") === "tablist";

describe("a scrolling strip's arrows on the web", () => {
  const scroll = jest.fn();
  beforeAll(() => {
    fakeLayout({
      widthOf: (node) => (isContent(node) ? 700 : 300),
      leftOf: (node) => (node.getAttribute("aria-label") === "Decided, 11" ? 400 : 0),
    });
    // jsdom has no element scrolling at all.
    Object.defineProperty(Element.prototype, "scroll", { configurable: true, value: scroll });
  });

  it("moves the strip on a click, and keeps out of the keyboard's and screen readers' way", async () => {
    const { container } = await renderOnWeb(
      <SegmentedControl
        accessibilityLabel="Hotel sections"
        scrollable
        options={OPTIONS}
        value="waiting"
        onChange={() => undefined}
      />,
    );
    await reportLayout();
    const arrow = byRole(container, "button");
    expect(arrow.getAttribute("aria-label")).toBe("More tabs");
    expect(arrow.tabIndex).toBe(-1);
    expect(arrow.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(byRole(container, "tablist").contains(arrow)).toBe(false);

    scroll.mockClear();
    await act(async () => arrow.click());
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ left: 210 }));
  });

  it("brings a tab the keyboard moves to clear of the arrows, and leaves Space alone", async () => {
    const { container } = await renderOnWeb(
      <SegmentedControl
        accessibilityLabel="Hotel sections"
        scrollable
        options={OPTIONS}
        value="waiting"
        onChange={() => undefined}
      />,
    );
    await reportLayout();
    scroll.mockClear();
    await pressKey(tab(container, 1), " ");
    expect(scroll).not.toHaveBeenCalled();
    // The second tab starts at 400 and is 300 wide in a strip 300 wide: its middle goes to the middle.
    await pressKey(tab(container, 1), "Tab");
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ left: 400 }));
  });
});
