import { Platform, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { focusIn, mockFrames, mockKeyboard, nextFrame } from "../../test/keyboard";
import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { SignInLayout } from "./sign-in-layout";

/** A phone 844 tall. Its page runs under the clock (47), and the keyboard leaves 508 of it. */
const PHONE = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, bottom: 34, left: 0, right: 0 },
};
const ROOM = 508;
const CLEAR = 16;

/** Where the box being typed in, and the form it is in, stand in the page as the phone would measure them. */
const MOBILE = { field: { y: 430, height: 80 }, form: { y: 430, height: 240 } };
let standing = MOBILE;
let scrollTo: jest.SpyInstance;
let keyboard: ReturnType<typeof mockKeyboard>;

const page = () => screen.getByTestId("sign-in-scroll");
const layOut = (height: number) =>
  fireEvent(page(), "layout", {
    persist: () => undefined,
    nativeEvent: { layout: { x: 0, y: 0, width: 390, height } },
  });
const grow = (height: number) => fireEvent(page(), "contentSizeChange", 390, height);
const scrolledTo = (y: number) =>
  fireEvent(page(), "scroll", { nativeEvent: { contentOffset: { x: 0, y } } });
const tapBox = async (box = "Text me a code") => {
  await focusIn(screen.getByText(box));
  await nextFrame();
};

type Measured = (x: number, y: number, width: number, height: number) => void;
const measuredAs =
  (which: keyof typeof MOBILE) =>
  (...args: unknown[]) =>
    (args[1] as Measured)(0, standing[which].y, 390, standing[which].height);

async function openPage() {
  await renderWithProviders(
    <SafeAreaProvider initialMetrics={PHONE}>
      <SignInLayout
        testID="sign-in"
        audience="client"
        title="Welcome back"
        aside={<Text>Help</Text>}
      >
        <Text>Text me a code</Text>
      </SignInLayout>
    </SafeAreaProvider>,
  );
  await grow(1200);
  await layOut(844);
}

describe("SignInLayout and a phone's keyboard", () => {
  beforeEach(() => {
    standing = MOBILE;
    keyboard = mockKeyboard({ top: ROOM, bottom: 844, width: 390 });
    mockFrames();
    scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => undefined);
    // React Native's own stand-in for a scroll view is one mock for every test: restoring keeps its calls.
    scrollTo.mockClear();
    jest.spyOn(ScrollView.prototype, "getInnerViewRef").mockReturnValue({} as never);
    jest
      .spyOn(ScrollView.prototype, "measureInWindow")
      .mockImplementation((...args: unknown[]) => (args[0] as Measured)(0, 0, 390, 844));
    jest.spyOn(View.prototype, "measureLayout").mockImplementation(measuredAs("form"));
    jest.spyOn(TextInput.State, "currentlyFocusedInput").mockReturnValue({
      measureLayout: measuredAs("field"),
    } as unknown as ReturnType<typeof TextInput.State.currentlyFocusedInput>);
  });
  afterEach(() => jest.restoreAllMocks());

  it("brings up the button at the form's foot with the box being typed in", async () => {
    await openPage();
    await keyboard.show();
    await tapBox();
    expect(scrollTo).toHaveBeenLastCalledWith({
      y: 430 + 240 + CLEAR - ROOM,
      animated: true,
    });
  });

  it("keeps the form's top below the clock when there is no room for all of it", async () => {
    // The code step on a small phone: the code to copy stands over the boxes for it.
    standing = { field: { y: 620, height: 60 }, form: { y: 400, height: 480 } };
    await openPage();
    await keyboard.show();
    await tapBox();
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 400 - CLEAR - 47, animated: true });
  });

  it("shows the box being typed in before anything else", async () => {
    standing = { field: { y: 820, height: 60 }, form: { y: 400, height: 560 } };
    await openPage();
    await keyboard.show();
    await tapBox();
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 820 + 60 + CLEAR - ROOM, animated: true });
  });

  it("keeps the button in sight as a line under the box pushes it down", async () => {
    await openPage();
    await keyboard.show();
    await tapBox();
    await scrolledTo(430 + 240 + CLEAR - ROOM);
    standing = { field: MOBILE.field, form: { y: 430, height: 264 } };
    await grow(1224);
    expect(scrollTo).toHaveBeenLastCalledWith({
      y: 430 + 264 + CLEAR - ROOM,
      animated: false,
    });
  });

  it("stays where somebody has scrolled the button away themselves", async () => {
    await openPage();
    await keyboard.show();
    await tapBox();
    await scrolledTo(60);
    scrollTo.mockClear();
    standing = { field: MOBILE.field, form: { y: 430, height: 264 } };
    await grow(1224);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it("goes no further than a box under the form needs", async () => {
    standing = { field: { y: 760, height: 60 }, form: MOBILE.form };
    await openPage();
    await keyboard.show();
    await tapBox("Help");
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 760 + 60 + CLEAR - ROOM, animated: true });
  });

  it("does so on Android too, where the keyboard makes the page shorter", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await openPage();
    await tapBox();
    expect(scrollTo).not.toHaveBeenCalled();
    await layOut(ROOM);
    await nextFrame();
    expect(scrollTo).toHaveBeenLastCalledWith({
      y: 430 + 240 + CLEAR - ROOM,
      animated: true,
    });
  });

  it("leaves a browser to itself", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    await openPage();
    await tapBox();
    await layOut(ROOM);
    await nextFrame();
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
