// @vitest-environment jsdom
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { buttonNamed, byId, mount, press } from "./dom.test-utils";
import { TextField } from "./text-field";
import { useFocusFirstError } from "./use-focus-first-error";

const noop = () => undefined;

/** A form whose "Send" finds the same mistakes each time, given out of the page's order. */
function Form({ mistakes }: { readonly mistakes: Record<string, string> }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const ref = useFocusFirstError(errors);
  return (
    <form ref={ref}>
      <TextField id="name" label="Name" value="" onChange={noop} error={errors["name"]} />
      <TextField id="phone" label="Phone" value="" onChange={noop} error={errors["phone"]} />
      <button type="button" onClick={() => setErrors({ ...mistakes })}>
        Send
      </button>
    </form>
  );
}

describe("useFocusFirstError", () => {
  it("goes to the first field that needs fixing, in the page's order, on every try", async () => {
    const { host, unmount } = await mount(
      <Form mistakes={{ phone: "Enter it", name: "Enter it" }} />,
    );
    expect(document.activeElement).toBe(document.body);
    await press(buttonNamed(host, "Send"));
    expect(document.activeElement).toBe(byId("name"));
    byId("phone").focus();
    await press(buttonNamed(host, "Send"));
    expect(document.activeElement).toBe(byId("name"));
    unmount();
  });

  it("leaves the keyboard where it is when nothing is wrong", async () => {
    const { host, unmount } = await mount(<Form mistakes={{}} />);
    byId("phone").focus();
    await press(buttonNamed(host, "Send"));
    expect(document.activeElement).toBe(byId("phone"));
    unmount();
  });
});
