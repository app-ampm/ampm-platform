import { useState, type ReactNode } from "react";
import { Text } from "react-native";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { Drawer } from "../drawer";
import { Input } from "../input";
import { PictureViewer } from "../picture-viewer";
import { Sheet, type SheetProps } from "./sheet";
import { PageInFrontContext, SheetPageContext } from "./sheet-page";

const HIDDEN_TOO = { includeHiddenElements: true };
const pressButton = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const question = () => screen.queryByText("Leave without saving?", HIDDEN_TOO);
const note = () => screen.queryByTestId("note", HIDDEN_TOO);

const onClose = jest.fn();
const onReturn = jest.fn();

function NoteSheet(props: Partial<SheetProps>) {
  const [open, setOpen] = useState(props.open ?? true);
  const [text, setText] = useState("");
  const close = () => {
    onClose();
    setOpen(false);
  };
  return (
    <>
      <Text onPress={() => setOpen(true)}>Open it</Text>
      <Sheet onClose={close} title="Edit note" {...props} open={open}>
        <Input label="Note" value={text} onChangeText={setText} testID="note" />
      </Sheet>
    </>
  );
}

interface OnPageProps {
  readonly isInFront: boolean;
  readonly children: ReactNode;
}

const OnPage = ({ isInFront, children }: OnPageProps) => (
  <SheetPageContext value={{ isInFront, onReturn }}>{children}</SheetPageContext>
);

/** Draws a sheet on its page, and brings another page in front of it, or its own back. */
async function renderOnPage(sheet: ReactNode, isInFront = true) {
  const { rerender } = await renderWithProviders(<OnPage isInFront={isInFront}>{sheet}</OnPage>);
  const show = (isShown: boolean) => rerender(<OnPage isInFront={isShown}>{sheet}</OnPage>);
  return { cover: () => show(false), comeBack: () => show(true) };
}

beforeEach(() => {
  onClose.mockClear();
  onReturn.mockClear();
});

describe("Sheet when another page comes in front of its own", () => {
  it("closes, once, while nothing in it has changed", async () => {
    const page = await renderOnPage(<NoteSheet />);
    expect(note()).toBeOnTheScreen();
    await page.cover();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(note()).toBeNull();
    await page.comeBack();
    expect(note()).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("asks about what was typed, and keeps it until the page is back for whoever stays", async () => {
    const page = await renderOnPage(<NoteSheet />);
    await fireEvent.changeText(screen.getByTestId("note"), "Vegetarian, no onion");
    await page.cover();
    expect(onClose).not.toHaveBeenCalled();
    expect(question()).toBeOnTheScreen();
    await pressButton("Stay here");
    expect(onReturn).toHaveBeenCalledTimes(1);
    expect(note()).toHaveDisplayValue("Vegetarian, no onion");
    await page.comeBack();
    expect(question()).toBeNull();
    expect(note()).toHaveDisplayValue("Vegetarian, no onion");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("closes for whoever leaves what was typed", async () => {
    const page = await renderOnPage(<NoteSheet />);
    await fireEvent.changeText(screen.getByTestId("note"), "Vegetarian, no onion");
    await page.cover();
    await pressButton("Leave it");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onReturn).not.toHaveBeenCalled();
    expect(note()).toBeNull();
  });

  it("goes on asking when it was asking already", async () => {
    const page = await renderOnPage(<NoteSheet />);
    await fireEvent.changeText(screen.getByTestId("note"), "Vegetarian, no onion");
    await fireEvent.press(screen.getAllByRole("button", { name: "Close" })[0]!);
    expect(question()).toBeOnTheScreen();
    await page.cover();
    expect(question()).toBeOnTheScreen();
    expect(onReturn).not.toHaveBeenCalled();
  });

  it("closes without a question where each choice applies as it is made", async () => {
    const page = await renderOnPage(<NoteSheet asksBeforeClosing={false} />);
    await fireEvent.changeText(screen.getByTestId("note"), "Vegetarian, no onion");
    await page.cover();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(note()).toBeNull();
  });

  it("waits for its page when it opens behind another one", async () => {
    const page = await renderOnPage(<NoteSheet open={false} />, false);
    await fireEvent.press(screen.getByText("Open it"));
    expect(note()).toBeNull();
    await page.comeBack();
    expect(note()).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("is out of sight while it can't be closed, a save on its way", async () => {
    const page = await renderOnPage(<NoteSheet onClose={() => undefined} />);
    await page.cover();
    expect(note()).toBeNull();
    await page.comeBack();
    expect(note()).toBeOnTheScreen();
  });

  it.each([
    [
      "the drawer",
      <Drawer key="drawer" open onClose={onClose} title="Menu">
        <Text testID="note">The whole menu</Text>
      </Drawer>,
    ],
    [
      "a picture",
      <PictureViewer
        key="picture"
        open
        onClose={onClose}
        source={{ uri: "https://ampm.test/stage.jpg" }}
        alt="The stage"
        caption="The sangeet stage"
        testID="note"
      />,
    ],
  ])("closes %s too", async (_what, window) => {
    const page = await renderOnPage(window);
    expect(note()).toBeOnTheScreen();
    await page.cover();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(note()).toBeNull();
  });
});

describe("Sheet that is part of no page", () => {
  /** Draws it over a page, and lets another one come in front. */
  async function renderOverPages() {
    const over = (page: string) => (
      <PageInFrontContext value={page}>
        <NoteSheet />
      </PageInFrontContext>
    );
    const { rerender } = await renderWithProviders(over("leads"));
    return { goTo: (page: string) => rerender(over(page)) };
  }

  it("goes with the page it was opened over", async () => {
    const app = await renderOverPages();
    await app.goTo("leads");
    expect(onClose).not.toHaveBeenCalled();
    await app.goTo("chat");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(note()).toBeNull();
    await fireEvent.press(screen.getByText("Open it"));
    expect(note()).toBeOnTheScreen();
  });

  it("asks about what was typed, and stays over the new page for whoever stays", async () => {
    const app = await renderOverPages();
    await fireEvent.changeText(screen.getByTestId("note"), "A call on Monday");
    await app.goTo("chat");
    expect(question()).toBeOnTheScreen();
    await pressButton("Stay here");
    expect(question()).toBeNull();
    expect(note()).toHaveDisplayValue("A call on Monday");
    await app.goTo("inbox");
    await pressButton("Leave it");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(note()).toBeNull();
  });
});
