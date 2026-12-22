import { Platform, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { mockKeyboard } from "../../test/keyboard";
import { fireEvent, renderWithProviders, screen } from "../../test/render";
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

  /** A page 1,400 long in a window that shows 700 of it. */
  async function openPage(props: ScreenProps = {}) {
    await renderWithProviders(
      <SafeAreaProvider initialMetrics={PHONE}>
        <Screen testID="screen" {...props}>
          <Text>About the hotel</Text>
        </Screen>
      </SafeAreaProvider>,
    );
    await grow(1400);
    await layOut(700);
  }

  beforeEach(() => {
    box = { y: 700, height: 120 };
    scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => undefined);
    jest.spyOn(ScrollView.prototype, "getInnerViewRef").mockReturnValue({} as never);
    jest.spyOn(TextInput.State, "currentlyFocusedInput").mockReturnValue({
      measureLayout: (_in: unknown, done: (...at: number[]) => void) =>
        done(0, box.y, 390, box.height),
    } as unknown as ReturnType<typeof TextInput.State.currentlyFocusedInput>);
  });
  afterEach(() => jest.restoreAllMocks());

  it("brings it above the footer the keyboard lifts, and follows its last line", async () => {
    await openPage(FOOTER);
    await scrolledTo(300);
    expect(scrollTo).not.toHaveBeenCalled();

    await layOut(364);
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 700 + 120 + 16 - 364, animated: true });
    await scrolledTo(472);
    box = { y: 700, height: 144 };
    await grow(1424);
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 700 + 144 + 16 - 364, animated: false });
  });

  it("brings up the next one, tapped while the keyboard is there", async () => {
    await openPage(FOOTER);
    await layOut(364);
    await scrolledTo(472);
    scrollTo.mockClear();
    box = { y: 900, height: 120 };
    await fireEvent(page(), "focus");
    expect(scrollTo).toHaveBeenCalledWith({ y: 900 + 120 + 16 - 364, animated: true });
  });

  it("does so on a page that opens on a picture, which keeps the night behind its clock", async () => {
    await openPage({ ...FOOTER, edges: "bleed" });
    await scrolledTo(300);
    expect(screen.getByTestId("screen-clock-strip")).toBeOnTheScreen();
    await layOut(364);
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 700 + 120 + 16 - 364, animated: true });
    // One that shows already, 472 down the page, stays where it is.
    await scrolledTo(472);
    scrollTo.mockClear();
    await fireEvent(page(), "focus");
    expect(scrollTo).not.toHaveBeenCalled();
    await scrolledTo(0);
    expect(screen.queryByTestId("screen-clock-strip")).toBeNull();
  });

  it("leaves a page without a footer to iOS, which makes room in it and scrolls it", async () => {
    await openPage();
    expect(page()).toHaveProp("automaticallyAdjustKeyboardInsets", true);
    await fireEvent(page(), "focus");
    await layOut(364);
    await grow(1424);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it.each(["android", "web"] as const)("changes nothing on %s", async (os) => {
    jest.replaceProperty(Platform, "OS", os);
    await openPage(FOOTER);
    await layOut(364);
    expect(scrollTo).not.toHaveBeenCalled();
    for (const listener of ["onFocus", "onLayout", "onContentSizeChange", "onScroll"])
      expect(page()).not.toHaveProp(listener);
  });
});
