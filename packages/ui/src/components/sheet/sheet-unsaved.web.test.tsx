import { useState } from "react";

import { act, allByRole, pressKey, renderOnWeb } from "../../test/web";
import { Input } from "../input";
import { PageHoldContext, type PageHoldProps } from "./page-hold";
import { Sheet } from "./sheet";

// Closing waits for no animation here: jsdom plays none.
jest.mock("../../hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }));

function NoteSheet({ onClose }: { readonly onClose: () => void }) {
  const [open, setOpen] = useState(true);
  const [note, setNote] = useState("");
  const close = () => {
    onClose();
    setOpen(false);
  };
  return (
    <Sheet open={open} onClose={close} title="Edit note">
      <Input label="Note" value={note} onChangeText={setNote} />
    </Sheet>
  );
}

const field = () => document.querySelector("input");
const dialogs = () => allByRole(document, "dialog").map((dialog) => dialog.textContent);

async function type(text: string) {
  const input = field();
  if (!input) throw new Error("No field");
  await act(async () => {
    input.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function pressButton(name: string) {
  const button = allByRole(document, "button").find((each) => each.textContent === name);
  await act(async () => button?.click());
}

describe("Sheet with something not saved in it, in a browser", () => {
  it("asks on Escape in a dialog of its own, and another Escape goes back to the field", async () => {
    const onClose = jest.fn();
    await renderOnWeb(<NoteSheet onClose={onClose} />);
    await type("Vegetarian, no onion");
    await pressKey(document.body, "Escape");
    expect(dialogs()).toEqual([expect.stringContaining("Leave without saving?")]);
    await pressKey(document.body, "Escape");
    expect(dialogs()).toEqual([expect.stringContaining("Edit note")]);
    expect(field()?.value).toBe("Vegetarian, no onion");
    expect(document.activeElement).toBe(field());
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes both for whoever leaves", async () => {
    const onClose = jest.fn();
    await renderOnWeb(<NoteSheet onClose={onClose} />);
    await type("Vegetarian, no onion");
    await pressKey(document.body, "Escape");
    await pressButton("Leave it");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(dialogs()).toEqual([]);
  });

  it("holds the page once a field is touched, and asks when Back is pressed", async () => {
    const hold: { current: PageHoldProps | null } = { current: null };
    const PageHold = (props: PageHoldProps) => {
      hold.current = props;
      return null;
    };
    await renderOnWeb(
      <PageHoldContext value={PageHold}>
        <NoteSheet onClose={() => undefined} />
      </PageHoldContext>,
    );
    expect(hold.current?.isHeld).toBe(false);
    await type("Vegetarian, no onion");
    expect(hold.current?.isHeld).toBe(true);
    await act(async () => hold.current?.onBack());
    expect(dialogs()).toEqual([expect.stringContaining("Leave without saving?")]);
    await pressButton("Leave it");
    expect(hold.current?.isHeld).toBe(false);
  });
});
