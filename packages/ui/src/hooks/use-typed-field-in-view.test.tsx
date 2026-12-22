import { Platform, ScrollView, Text, TextInput } from "react-native";

import { act, fireEvent, renderWithProviders, screen } from "../test/render";
import { scrollToFollow, scrollToReveal, useTypedFieldInView } from "./use-typed-field-in-view";

describe("scrollToReveal", () => {
  const view = { offset: 100, viewport: 300 };

  it("leaves a box alone that shows, with 16 under it", () => {
    expect(scrollToReveal({ y: 200, height: 96 }, view)).toBeNull();
    expect(scrollToReveal({ y: 288, height: 96 }, view)).toBeNull();
  });

  it("brings a box from below the fold just above it, 16 clear", () => {
    expect(scrollToReveal({ y: 500, height: 96 }, view)).toBe(500 + 96 + 16 - 300);
  });

  it("shows a box taller than the room from its top, and leaves one that is being read further down", () => {
    expect(scrollToReveal({ y: 300, height: 900 }, view)).toBe(284);
    expect(scrollToReveal({ y: 50, height: 900 }, view)).toBeNull();
  });

  it("does nothing before the list is measured", () => {
    expect(scrollToReveal({ y: 500, height: 96 }, { offset: 0, viewport: 0 })).toBeNull();
  });
});

describe("scrollToFollow", () => {
  const view = { offset: 100, viewport: 300 };

  it("follows a box that showed to its foot, even with nothing under it", () => {
    const before = { y: 304, height: 96 };
    expect(scrollToFollow({ y: 304, height: 120 }, before, view)).toBe(304 + 120 + 16 - 300);
  });

  it("stays where it is for a box whose foot was out of view, or that still fits", () => {
    expect(scrollToFollow({ y: 200, height: 324 }, { y: 200, height: 300 }, view)).toBeNull();
    expect(scrollToFollow({ y: 200, height: 120 }, { y: 200, height: 96 }, view)).toBeNull();
    expect(scrollToFollow({ y: 304, height: 120 }, null, view)).toBeNull();
  });
});

/** Where the box being typed in stands in the content, as the phone would measure it. */
let box = { y: 400, height: 96 };
const scrollTo = jest.fn();

function Form() {
  const { scroll, ...list } = useTypedFieldInView();
  return (
    <ScrollView
      ref={(view) => {
        scroll.current = view && Object.assign(view, { scrollTo, getInnerViewRef: () => view });
      }}
      testID="list"
      {...list}
    >
      <Text>Description</Text>
    </ScrollView>
  );
}

const list = () => screen.getByTestId("list");
const layOut = (height: number) =>
  fireEvent(list(), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 350, height } } });
const grow = (height: number) => fireEvent(list(), "contentSizeChange", 350, height);
const scrolledTo = (y: number) =>
  fireEvent(list(), "scroll", { nativeEvent: { contentOffset: { x: 0, y } } });

async function openForm() {
  await renderWithProviders(<Form />);
  await grow(1000);
  await layOut(600);
}

describe("useTypedFieldInView", () => {
  beforeEach(() => {
    box = { y: 400, height: 96 };
    scrollTo.mockClear();
    jest.spyOn(TextInput.State, "currentlyFocusedInput").mockReturnValue({
      measureLayout: (_in: unknown, done: (...at: number[]) => void) =>
        done(0, box.y, 350, box.height),
    } as unknown as ReturnType<typeof TextInput.State.currentlyFocusedInput>);
  });
  afterEach(() => jest.restoreAllMocks());

  it("brings the box back as the keyboard makes the list shorter", async () => {
    await openForm();
    expect(scrollTo).not.toHaveBeenCalled();
    await layOut(300);
    expect(scrollTo).toHaveBeenCalledWith({ y: 400 + 96 + 16 - 300, animated: true });
  });

  it("brings the next box up when the keyboard is there already", async () => {
    await openForm();
    await layOut(300);
    await scrolledTo(212);
    scrollTo.mockClear();
    box = { y: 520, height: 96 };
    await fireEvent(list(), "focus");
    expect(scrollTo).toHaveBeenCalledWith({ y: 520 + 96 + 16 - 300, animated: true });
  });

  it("follows the last line as a box of several lines grows", async () => {
    await openForm();
    await layOut(300);
    await scrolledTo(212);
    scrollTo.mockClear();
    box = { y: 400, height: 120 };
    await grow(1024);
    expect(scrollTo).toHaveBeenCalledWith({ y: 400 + 120 + 16 - 300, animated: false });
  });

  it("leaves whoever writes higher up in a long box where they are", async () => {
    box = { y: 100, height: 700 };
    await openForm();
    await layOut(300);
    await scrolledTo(150);
    scrollTo.mockClear();
    box = { y: 100, height: 724 };
    await grow(1024);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("moves nothing when the keyboard goes, or when nothing is being typed in", async () => {
    await openForm();
    await layOut(300);
    scrollTo.mockClear();
    await layOut(600);
    expect(scrollTo).not.toHaveBeenCalled();
    jest.spyOn(TextInput.State, "currentlyFocusedInput").mockReturnValue(null as never);
    await layOut(300);
    await grow(1100);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it.each(["android", "web"] as const)("leaves it to %s, which does it by itself", async (os) => {
    jest.replaceProperty(Platform, "OS", os);
    await openForm();
    await layOut(300);
    await act(async () => undefined);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
