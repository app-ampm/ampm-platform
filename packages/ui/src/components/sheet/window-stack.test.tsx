import { useState } from "react";
import { Platform } from "react-native";

import { act, fireEvent, renderWithProviders, screen } from "../../test/render";
import { Drawer } from "../drawer";
import { Input } from "../input";
import { Sheet } from "./sheet";
import { SheetPageContext } from "./sheet-page";

const HIDDEN_TOO = { includeHiddenElements: true };
const field = (name: string) => screen.queryByTestId(name, HIDDEN_TOO);
const pressButton = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

const onCloseUnder = jest.fn();
const onCloseOver = jest.fn();
const onReturn = jest.fn();

interface StackProps {
  readonly isInFront: boolean;
  readonly under: typeof Sheet | typeof Drawer;
}

/** A window with another one open over it, on a page: both have a field, and close as they are told. */
function Stack({ isInFront, under: Under }: StackProps) {
  const [isUnderOpen, setUnderOpen] = useState(true);
  const [isOverOpen, setOverOpen] = useState(true);
  const [text, setText] = useState("");
  const closeUnder = () => {
    onCloseUnder();
    setUnderOpen(false);
  };
  const closeOver = () => {
    onCloseOver();
    setOverOpen(false);
  };
  return (
    <SheetPageContext value={{ isInFront, onReturn }}>
      <Under open={isUnderOpen} onClose={closeUnder} title="New lead">
        <Input label="Name" value="" onChangeText={() => undefined} testID="name" />
        <Sheet open={isOverOpen} onClose={closeOver} title="Add a note" testID="over">
          <Input label="Note" value={text} onChangeText={setText} testID="note" />
        </Sheet>
      </Under>
    </SheetPageContext>
  );
}

async function renderStack(under: StackProps["under"] = Sheet) {
  const { rerender } = await renderWithProviders(<Stack isInFront under={under} />);
  // What iOS calls once the window has slid away; the stand-in for `Modal` never does.
  const { onDismiss } = screen.getByTestId("over").props as { readonly onDismiss?: () => void };
  return {
    cover: () => rerender(<Stack isInFront={false} under={under} />),
    comeBack: () => rerender(<Stack isInFront under={under} />),
    isGone: () => act(async () => onDismiss?.()),
  };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("A window under another one, when another page comes in front of theirs", () => {
  // iOS takes one away at a time: told to at once, it leaves the lower one there, unseen, over the page.
  it.each([
    ["sheet", Sheet],
    ["drawer", Drawer],
  ])("stays on an iPhone, as a %s, until the one over it is gone", async (_name, under) => {
    const stack = await renderStack(under);
    await stack.cover();
    expect(onCloseOver).toHaveBeenCalledTimes(1);
    expect(field("note")).toBeNull();
    expect(onCloseUnder).not.toHaveBeenCalled();
    expect(field("name")).toBeOnTheScreen();
    await stack.isGone();
    expect(onCloseUnder).toHaveBeenCalledTimes(1);
    expect(field("name")).toBeNull();
  });

  it("doesn't wait for ever where iOS says nothing, the one over it taken off the page", async () => {
    const stack = await renderStack();
    await stack.cover();
    expect(onCloseUnder).not.toHaveBeenCalled();
    await act(async () => jest.advanceTimersByTime(1000));
    expect(onCloseUnder).toHaveBeenCalledTimes(1);
  });

  it("closes together with it elsewhere", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    const stack = await renderStack();
    await stack.cover();
    expect(onCloseOver).toHaveBeenCalledTimes(1);
    expect(onCloseUnder).toHaveBeenCalledTimes(1);
  });

  it.each(["ios", "android"] as const)("keeps what was typed over it, on %s", async (os) => {
    jest.replaceProperty(Platform, "OS", os);
    const stack = await renderStack();
    await fireEvent.changeText(screen.getByTestId("note"), "Vegetarian, no onion");
    await stack.cover();
    await act(async () => jest.advanceTimersByTime(1000));
    expect(onCloseUnder).not.toHaveBeenCalled();
    await pressButton("Stay here");
    expect(onReturn).toHaveBeenCalledTimes(1);
    await stack.comeBack();
    expect(field("note")).toHaveDisplayValue("Vegetarian, no onion");
    expect(field("name")).toBeOnTheScreen();
  });

  it("goes after it for whoever leaves what was typed there", async () => {
    const stack = await renderStack();
    await fireEvent.changeText(screen.getByTestId("note"), "Vegetarian, no onion");
    await stack.cover();
    await pressButton("Leave it");
    expect(onCloseOver).toHaveBeenCalledTimes(1);
    await stack.isGone();
    expect(onCloseUnder).toHaveBeenCalledTimes(1);
  });
});
