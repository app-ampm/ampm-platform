import { Platform, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { mockFrames, mockKeyboard, nextFrame } from "../../test/keyboard";
import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { Sheet } from "../sheet";
import { Screen, type ScreenProps } from "./screen";

const PHONE = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, bottom: 34, left: 0, right: 0 },
};
const KEYBOARD_TOP = 508;

describe("Screen and a phone's keyboard", () => {
  afterEach(() => jest.restoreAllMocks());

  it.each(["ios", "android"] as const)("lifts its footer above it on %s", async (os) => {
    jest.replaceProperty(Platform, "OS", os);
    const keyboard = mockKeyboard({ top: KEYBOARD_TOP, bottom: 844, width: 390 });
    await renderWithProviders(
      <SafeAreaProvider initialMetrics={PHONE}>
        <Screen testID="screen" footer={<Text>Add hotel</Text>}>
          <Text>The hotel</Text>
        </Screen>
      </SafeAreaProvider>,
    );
    const room = screen.getByTestId("screen-keyboard");
    await fireEvent(room, "layout", {
      persist: () => undefined,
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } },
    });

    await keyboard.show();
    expect(room).toHaveStyle({ paddingBottom: 844 - KEYBOARD_TOP });
    // A height has no effect on a view that `flex-1` stretches: its grow and its basis win.
    expect(StyleSheet.flatten(room.props.style)).not.toHaveProperty("height");
    await keyboard.hide();
    expect(room).toHaveStyle({ paddingBottom: 0 });
  });
});

describe("Screen and a box of several lines", () => {
  /** Where the box being typed in stands in the page, as the phone would measure it. */
  let box = { y: 700, height: 120 };
  let scrollTo: jest.SpyInstance;
  let keyboard: ReturnType<typeof mockKeyboard>;
  const FOOTER = { footer: <Text>Add hotel</Text> };

  const page = () => screen.getByTestId("screen-scroll");
  const layOut = (height: number) =>
    fireEvent(page(), "layout", {
      persist: () => undefined,
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height } },
    });
  const grow = (height: number) => fireEvent(page(), "contentSizeChange", 390, height);
  const scrolledTo = (y: number) =>
    fireEvent(page(), "scroll", { nativeEvent: { contentOffset: { x: 0, y } } });
  /** The box takes the focus: an iPhone says so to the page once the keyboard is on its way. */
  const focusBox = () => fireEvent(page(), "focus", { stopPropagation: () => undefined });
  const tapBox = async () => {
    await focusBox();
    await nextFrame();
  };

  /** A page 1,400 long in a window that shows 700 of it, from 47 down: its foot stands at 747. */
  async function openPage(props: ScreenProps = {}) {
    await renderWithProviders(
      <SafeAreaProvider initialMetrics={PHONE}>
        <Screen testID="screen" {...props}>
          {props.children ?? <Text>About the hotel</Text>}
        </Screen>
      </SafeAreaProvider>,
    );
    await grow(1400);
    await layOut(700);
  }

  beforeEach(() => {
    box = { y: 700, height: 120 };
    keyboard = mockKeyboard({ top: KEYBOARD_TOP, bottom: 844, width: 390 });
    mockFrames();
    scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => undefined);
    // React Native's own stand-in for a scroll view is one mock for every test: restoring keeps its calls.
    scrollTo.mockClear();
    jest.spyOn(ScrollView.prototype, "getInnerViewRef").mockReturnValue({} as never);
    jest
      .spyOn(ScrollView.prototype, "measureInWindow")
      .mockImplementation((...args: unknown[]) =>
        (args[0] as (...at: number[]) => void)(0, 47, 390, 700),
      );
    jest.spyOn(TextInput.State, "currentlyFocusedInput").mockReturnValue({
      measureLayout: (_in: unknown, done: (...at: number[]) => void) =>
        done(0, box.y, 390, box.height),
    } as unknown as ReturnType<typeof TextInput.State.currentlyFocusedInput>);
  });
  afterEach(() => jest.restoreAllMocks());

  describe("with a footer, which the keyboard lifts", () => {
    it("brings it above the footer, and follows its last line", async () => {
      await openPage(FOOTER);
      await scrolledTo(300);
      await tapBox();
      await layOut(364);
      // The scroll view is told first and gets shorter after: asked now, iOS would stop at its old end.
      expect(scrollTo).not.toHaveBeenCalled();
      await nextFrame();
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 700 + 120 + 16 - 364, animated: true });
      await scrolledTo(472);
      box = { y: 700, height: 144 };
      await grow(1424);
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 700 + 144 + 16 - 364, animated: false });
    });

    it("brings up the last one on the page once the keyboard has come to rest", async () => {
      box = { y: 1264, height: 120 };
      await openPage(FOOTER);
      await scrolledTo(700);
      await keyboard.show();
      await tapBox();
      await layOut(364);
      await nextFrame();
      // The scroll view gets shorter in steps beside the keyboard, and iOS stops at the end it has by then.
      await scrolledTo(720);
      scrollTo.mockClear();
      await keyboard.settle();
      await nextFrame();
      expect(scrollTo).toHaveBeenCalledWith({ y: 1264 + 120 + 16 - 364, animated: true });
    });

    it("brings up the next one, tapped while the keyboard is there", async () => {
      await openPage(FOOTER);
      await tapBox();
      await layOut(364);
      await scrolledTo(472);
      scrollTo.mockClear();
      box = { y: 900, height: 120 };
      await tapBox();
      expect(scrollTo).toHaveBeenCalledWith({ y: 900 + 120 + 16 - 364, animated: true });
    });

    it("does so on a page that opens on a picture, which keeps the night behind its clock", async () => {
      await openPage({ ...FOOTER, edges: "bleed" });
      await scrolledTo(300);
      expect(screen.getByTestId("screen-clock-strip")).toBeOnTheScreen();
      await tapBox();
      await layOut(364);
      await nextFrame();
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 700 + 120 + 16 - 364, animated: true });
      // One that shows already, 472 down the page, stays where it is.
      await scrolledTo(472);
      scrollTo.mockClear();
      await tapBox();
      expect(scrollTo).not.toHaveBeenCalled();
      await scrolledTo(0);
      expect(screen.queryByTestId("screen-clock-strip")).toBeNull();
    });
  });

  describe("without one, where iOS makes the room inside the page and leaves it as tall as it was", () => {
    /** What the keyboard leaves of the page: its foot stood at 747, the keyboard's top at 508. */
    const ROOM = 700 - (747 - KEYBOARD_TOP);

    it("brings it above the keyboard, and follows its last line", async () => {
      await openPage();
      await scrolledTo(300);
      await keyboard.show();
      await tapBox();
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 700 + 120 + 16 - ROOM, animated: true });

      await scrolledTo(700 + 120 + 16 - ROOM);
      box = { y: 700, height: 144 };
      await grow(1424);
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 700 + 144 + 16 - ROOM, animated: false });
    });

    it("follows a line that iOS has put right on the keyboard, the box's own edge below it", async () => {
      box = { y: 100, height: 744 };
      await openPage();
      await scrolledTo(200);
      await keyboard.show();
      await focusBox();
      // iOS scrolls to the line itself: 12 of the box, under its last line, stay covered.
      await scrolledTo(844 - 12 - ROOM);
      await nextFrame();
      expect(scrollTo).not.toHaveBeenCalled();
      box = { y: 100, height: 768 };
      await grow(1424);
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 868 + 16 - ROOM, animated: false });
    });

    it("never undoes what iOS scrolled for a line low down in a long box", async () => {
      box = { y: 400, height: 900 };
      await openPage();
      await scrolledTo(300);
      await keyboard.show();
      await focusBox();
      // The page hears of that scroll after the focus. The box's top, at 400, would hide the line again.
      await scrolledTo(560);
      await nextFrame();
      expect(scrollTo).not.toHaveBeenCalled();
    });

    it("brings it back when the keyboard grows, and moves nothing when it goes", async () => {
      await openPage();
      await keyboard.show();
      await tapBox();
      await scrolledTo(700 + 120 + 16 - ROOM);
      scrollTo.mockClear();
      await keyboard.show(KEYBOARD_TOP - 45);
      await nextFrame();
      expect(scrollTo).toHaveBeenLastCalledWith({ y: 700 + 120 + 16 - ROOM + 45, animated: true });
      scrollTo.mockClear();
      box = { y: 1200, height: 120 };
      await keyboard.hide();
      await nextFrame();
      expect(scrollTo).not.toHaveBeenCalled();
    });

    it("takes the whole page for free again once the keyboard has gone", async () => {
      await openPage();
      await keyboard.show();
      await keyboard.hide();
      box = { y: 500, height: 120 };
      await tapBox();
      expect(scrollTo).not.toHaveBeenCalled();
    });

    it("leaves the room itself to iOS, so it is never made twice", async () => {
      await openPage();
      await fireEvent(screen.getByTestId("screen-keyboard"), "layout", {
        persist: () => undefined,
        nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } },
      });
      await keyboard.show();
      expect(page()).toHaveProp("automaticallyAdjustKeyboardInsets", true);
      expect(page()).not.toHaveProp("contentInset");
      expect(screen.getByTestId("screen-keyboard")).not.toHaveStyle({
        paddingBottom: 844 - KEYBOARD_TOP,
      });
    });
  });

  it.each([
    ["with a footer", FOOTER],
    ["without one", {}],
  ])("stays where it is, %s, for a box in a pop-up opened from it", async (_page, props) => {
    await openPage({
      ...props,
      children: (
        <Sheet open onClose={() => undefined} title="Add a venue" testID="sheet">
          <Text>Description</Text>
        </Sheet>
      ),
    });
    await keyboard.show();
    const stopPropagation = jest.fn();
    await fireEvent(screen.getByText("Description"), "focus", { stopPropagation });
    await layOut(364);
    await keyboard.settle();
    await grow(1424);
    await nextFrame();
    // The pop-up's own list took the box, and told nobody behind it.
    expect(stopPropagation).toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it.each([
    ["android", FOOTER],
    ["android", {}],
    ["web", FOOTER],
    ["web", {}],
  ] as const)("moves nothing on %s", async (os, props) => {
    jest.replaceProperty(Platform, "OS", os);
    await openPage(props);
    if (os === "android") await tapBox();
    await keyboard.show();
    await layOut(364);
    await keyboard.settle();
    await nextFrame();
    expect(scrollTo).not.toHaveBeenCalled();
    if (os === "web")
      for (const listener of ["onFocus", "onLayout", "onContentSizeChange", "onScroll"])
        expect(page()).not.toHaveProp(listener);
  });
});
