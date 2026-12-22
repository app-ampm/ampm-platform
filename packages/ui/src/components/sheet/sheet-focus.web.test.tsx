import { useState, type ReactNode } from "react";

import { act, allByRole, renderOnWeb } from "../../test/web";
import { Checkbox } from "../checkbox";
import { ConfirmSheet } from "../confirm-sheet";
import { Drawer } from "../drawer";
import { Input } from "../input";
import { Select } from "../select";
import { Text } from "../text";
import { Sheet } from "./sheet";

// Opening waits for no animation here: jsdom plays none.
jest.mock("../../hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }));

/** The browser's answer to "is there a mouse?": a computer has one, a phone only a finger. */
const device = { hasMouse: true };
beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => ({ matches: query === "(pointer: fine)" && device.hasMouse }),
  });
});
beforeEach(() => {
  device.hasMouse = true;
});

const nothing = () => undefined;
const names = () => allByRole(document, "dialog").map((each) => each.getAttribute("aria-label"));
const focused = () => {
  const element = document.activeElement;
  return element?.getAttribute("aria-label") ?? element?.textContent;
};

function OpenedSheet({ children }: { readonly children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="Edit the note">
      {children}
    </Sheet>
  );
}

const NOTE = <Input label="Note" value="" onChangeText={nothing} multiline />;

describe("A pop-up in a browser", () => {
  it("is called by its title", async () => {
    await renderOnWeb(<OpenedSheet>{NOTE}</OpenedSheet>);
    expect(names()).toEqual(["Edit the note"]);
  });

  it("gives a menu over the page its name too", async () => {
    await renderOnWeb(
      <Drawer open onClose={nothing} title="Menu">
        <Text>Home</Text>
      </Drawer>,
    );
    expect(names()).toEqual(["Menu"]);
  });

  it("starts in the first box of a form, on a computer", async () => {
    await renderOnWeb(
      <OpenedSheet>
        <Input label="Not yours to change" value="" onChangeText={nothing} disabled />
        {NOTE}
      </OpenedSheet>,
    );
    expect(focused()).toBe("Note");
  });

  it("does not jump over a choice that comes before the box", async () => {
    await renderOnWeb(
      <OpenedSheet>
        <Select
          label="Stage"
          value={null}
          options={[]}
          onChange={nothing}
          placeholder="Choose a stage"
        />
        {NOTE}
      </OpenedSheet>,
    );
    expect(focused()).toBe("Stage: Choose a stage");
  });

  it("starts at a tick box as it does in a text one", async () => {
    await renderOnWeb(
      <OpenedSheet>
        <Checkbox label="Tell the client" checked={false} onCheckedChange={nothing} />
        {NOTE}
      </OpenedSheet>,
    );
    expect(focused()).toBe("Tell the client");
  });

  it("leaves the box alone on a phone, whose keyboard would cover the form", async () => {
    device.hasMouse = false;
    await renderOnWeb(<OpenedSheet>{NOTE}</OpenedSheet>);
    expect(focused()).not.toBe("Note");
  });

  it("asks for the reason first where a confirmation needs one", async () => {
    await renderOnWeb(
      <ConfirmSheet
        open
        onClose={nothing}
        onConfirm={nothing}
        title="Close this lead?"
        description="It leaves the list."
        confirmLabel="Close it"
      >
        <Input label="Reason" value="" onChangeText={nothing} />
      </ConfirmSheet>,
    );
    expect(names()).toEqual(["Close this lead?"]);
    expect(focused()).toBe("Reason");
  });

  it("gives the focus back to what opened it", async () => {
    function Page() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Edit</button>
          <Sheet open={open} onClose={() => setOpen(false)} title="Edit the note" testID="note">
            {NOTE}
          </Sheet>
        </>
      );
    }
    const { container } = await renderOnWeb(<Page />);
    const opener = container.querySelector("button");
    await act(async () => {
      opener?.focus();
      opener?.click();
    });
    expect(focused()).toBe("Note");
    const cross = allByRole(document, "button").at(-1);
    await act(async () => cross?.click());
    expect(names()).toEqual([]);
    expect(document.activeElement).toBe(opener);
  });
});
