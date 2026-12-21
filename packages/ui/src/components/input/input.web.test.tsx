import { act, createRef, type ComponentRef } from "react";
import type { TextInput } from "react-native";

import { renderOnWeb } from "../../test/web";
import { Input } from "./input";

/** The text of an element as a screen reader takes it: without the parts hidden from it. */
function spokenText(element: Element | null): string {
  if (!element) return "";
  const copy = element.cloneNode(true);
  if (!(copy instanceof Element)) return "";
  copy.querySelectorAll('[aria-hidden="true"]').forEach((part) => part.remove());
  return copy.textContent ?? "";
}

// On the web the field is named by its label element (aria-labelledby, which wins over aria-label):
// the drawn asterisk must stay out of that name, and the field says it is required itself.
describe("Input on the web", () => {
  it("names a required field by its label, without the asterisk, and marks it required", async () => {
    const { container } = await renderOnWeb(<Input label="Work email" required />);
    const field = container.querySelector("input");
    expect(field?.getAttribute("aria-required")).toBe("true");
    const labelId = field?.getAttribute("aria-labelledby") ?? "";
    const label = document.getElementById(labelId);
    expect(label?.textContent).toBe("Work email *");
    expect(spokenText(label)).toBe("Work email");
    expect(label?.hasAttribute("aria-label")).toBe(false);
  });

  it("leaves an optional field unmarked", async () => {
    const { container } = await renderOnWeb(<Input label="Company" />);
    expect(container.querySelector("input")?.getAttribute("aria-required")).toBe("false");
  });

  it("starts typing from a press anywhere on the frame, its label included, and hands on the ref", async () => {
    const ref = createRef<ComponentRef<typeof TextInput>>();
    const { container } = await renderOnWeb(
      <Input look="bar" label="Hotel’s name" leadingIcon="search" ref={ref} testID="name" />,
    );
    const field = container.querySelector("input");
    expect(ref.current).toBe(field);
    const label = [...container.querySelectorAll('[aria-hidden="true"]')].find(
      (part) => part.textContent === "Hotel’s name",
    );
    await act(async () => {
      label?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(document.activeElement).toBe(field);
    // The frame is not a stop of its own for the Tab key.
    expect(container.querySelectorAll('[tabindex="0"]')).toHaveLength(0);
  });
});
