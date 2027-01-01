import { act, fireEvent, renderWithProviders, screen } from "../../test/render";
import { Button } from "../button";
import { createChangeWatch, type ChangeWatch } from "./change-watch";
import { ToastProvider, useToast } from "./toast-provider";
import type { ToastTone } from "./toast.types";

const NOTE = "PATCH /hotels/saved/1";
const OTHER_NOTE = "PATCH /hotels/saved/2";

function Say({ title, tone }: { readonly title: string; readonly tone: ToastTone }) {
  const toast = useToast();
  return <Button onPress={() => toast.show({ title, tone })}>{`Say ${title}`}</Button>;
}

const show = (changes: ChangeWatch) =>
  renderWithProviders(
    <ToastProvider changes={changes}>
      <Say title="Could not save" tone="danger" />
      <Say title="Saved" tone="success" />
    </ToastProvider>,
  );

const say = (title: string) =>
  fireEvent.press(screen.getByRole("button", { name: `Say ${title}` }));

describe("what said that a change failed", () => {
  it("goes once the same change is made, and not before", async () => {
    const changes = createChangeWatch();
    await show(changes);
    changes.heard(NOTE, false);
    await say("Could not save");
    await act(() => changes.heard(OTHER_NOTE, true));
    expect(screen.getByText("Could not save")).toBeOnTheScreen();
    await act(() => changes.heard(NOTE, true));
    expect(screen.queryByText("Could not save")).toBeNull();
  });

  it("is nobody's when it comes up long after, or when it is good news", async () => {
    let now = 0;
    const changes = createChangeWatch(() => now);
    await show(changes);
    changes.heard(NOTE, false);
    await say("Saved");
    now = 5_000;
    await say("Could not save");
    await act(() => changes.heard(NOTE, true));
    expect(screen.getByText("Could not save")).toBeOnTheScreen();
  });
});
