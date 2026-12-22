import { useState } from "react";

import { FIRST_MESSAGE_DELAY_MS, LIVE_REGION_ID } from "../../lib/live-region.web";
import { act, allByRole, byRole, clickOn, renderOnWeb } from "../../test/web";
import { Sheet } from "../sheet";
import { useToast } from "./toast-provider";

// Closing waits for no animation here: jsdom plays none.
jest.mock("../../hooks/use-reduced-motion", () => ({ useReducedMotion: () => true }));

const FAILED = "We couldn’t save the note";
const failure = { title: FAILED, tone: "danger" } as const;

function Page() {
  const toasts = useToast();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Add a note</button>
      <button onClick={() => toasts.show(failure)}>Fail on the page</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Note">
        <button onClick={() => toasts.show(failure)}>Save</button>
        <button onClick={() => setOpen(false)}>Cancel</button>
      </Sheet>
    </>
  );
}

const press = async (words: string) => {
  const button = [...document.querySelectorAll("button")].find(
    (each) => each.textContent === words,
  );
  if (!button) throw new Error(`No button "${words}"`);
  await clickOn(button);
};
const settle = () => act(async () => void jest.advanceTimersByTime(FIRST_MESSAGE_DELAY_MS));
const heard = () => allByRole(document, "log").map((region) => region.textContent);

// Safari leaves out what stands beside an open `aria-modal` window, its live region included.
describe("a toast while a pop-up is open, in a browser", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    document.getElementById(LIVE_REGION_ID)?.remove();
  });

  it("is drawn in the dialog and spoken from inside it, once", async () => {
    await renderOnWeb(<Page />);
    await press("Add a note");
    await press("Save");
    await settle();
    const dialog = byRole(document, "dialog");
    expect(byRole(dialog, "log").textContent).toBe(FAILED);
    expect(heard()).toEqual([FAILED]);
    expect(dialog.querySelectorAll('[aria-label="Dismiss"]')).toHaveLength(1);
  });

  it("is not spoken again on the page it stays on when the dialog closes", async () => {
    const { container } = await renderOnWeb(<Page />);
    await press("Add a note");
    await press("Save");
    await settle();
    await press("Cancel");
    await settle();
    expect(allByRole(document, "dialog")).toEqual([]);
    expect(container.textContent).toContain(FAILED);
    expect(heard()).toEqual([]);
  });

  it("is spoken by the page's own region while only the page is there, and not again in the dialog", async () => {
    await renderOnWeb(<Page />);
    await press("Fail on the page");
    await settle();
    expect(document.getElementById(LIVE_REGION_ID)?.textContent).toBe(FAILED);
    await press("Add a note");
    await settle();
    expect(byRole(document, "dialog").textContent).toContain(FAILED);
    expect(heard()).toEqual([FAILED]);
  });
});
