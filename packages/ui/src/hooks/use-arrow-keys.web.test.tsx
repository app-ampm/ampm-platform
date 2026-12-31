import { useState } from "react";
import { Pressable, View } from "react-native";

import { act, allByRole, pressKey, renderOnWeb } from "../test/web";
import { useArrowKeys } from "./use-arrow-keys";

const PLACES = ["Udaipur", "Jaipur", "Goa", "Delhi"];

/** Four places to choose from, of which Goa is full. */
function Places({ chosen = null }: { readonly chosen?: string | null }) {
  const [value, setValue] = useState(chosen);
  return (
    <View role="radiogroup" aria-label="Where" {...useArrowKeys("radio")}>
      {PLACES.map((place) => (
        <Pressable
          key={place}
          role="radio"
          aria-label={place}
          aria-checked={place === value}
          disabled={place === "Goa"}
          onPress={() => setValue(place)}
        />
      ))}
    </View>
  );
}

const nameOf = (element: Element | null) => element?.getAttribute("aria-label");
const stopsOf = (container: HTMLElement) =>
  allByRole(container, "radio")
    .filter((one) => one.tabIndex === 0)
    .map(nameOf);

async function focusOn(container: HTMLElement, place: string): Promise<void> {
  await act(async () => allByRole(container, "radio")[PLACES.indexOf(place)]?.focus());
}

/** Presses a key where the focus is, and answers where it is then. */
async function press(key: string) {
  const event = await pressKey(document.activeElement as HTMLElement, key);
  return { at: nameOf(document.activeElement), isTaken: event.defaultPrevented };
}

describe("useArrowKeys in a browser", () => {
  it("is one stop of the Tab key: the chosen one, or the first while none is", async () => {
    const { container } = await renderOnWeb(<Places />);
    expect(stopsOf(container)).toEqual(["Udaipur"]);
    const { container: other } = await renderOnWeb(<Places chosen="Delhi" />);
    expect(stopsOf(other)).toEqual(["Delhi"]);
  });

  it("goes through them with the arrows, past one that can't be chosen and round at the ends", async () => {
    const { container } = await renderOnWeb(<Places />);
    await focusOn(container, "Udaipur");
    expect(await press("ArrowRight")).toEqual({ at: "Jaipur", isTaken: true });
    expect(await press("ArrowDown")).toEqual({ at: "Delhi", isTaken: true });
    expect(await press("ArrowRight")).toEqual({ at: "Udaipur", isTaken: true });
    expect(await press("ArrowLeft")).toEqual({ at: "Delhi", isTaken: true });
    expect(await press("Home")).toEqual({ at: "Udaipur", isTaken: true });
    expect(await press("End")).toEqual({ at: "Delhi", isTaken: true });
    expect(stopsOf(container)).toEqual(["Delhi"]);
  });

  it("chooses with Space and not by moving there", async () => {
    const { container } = await renderOnWeb(<Places />);
    await focusOn(container, "Udaipur");
    await press("ArrowRight");
    const checked = () =>
      allByRole(container, "radio").map((one) => one.getAttribute("aria-checked"));
    expect(checked()).toEqual(["false", "false", "false", "false"]);
    expect(await press(" ")).toEqual({ at: "Jaipur", isTaken: true });
    expect(checked()).toEqual(["false", "true", "false", "false"]);
  });

  it("leaves every other key to the page", async () => {
    const { container } = await renderOnWeb(<Places />);
    await focusOn(container, "Udaipur");
    expect(await press("a")).toEqual({ at: "Udaipur", isTaken: false });
    expect(await press("PageDown")).toEqual({ at: "Udaipur", isTaken: false });
  });
});
