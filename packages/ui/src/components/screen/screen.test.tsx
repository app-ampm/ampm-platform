import type { ReactElement } from "react";
import { ScrollView, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { mockFrames, mockKeyboard, nextFrame } from "../../test/keyboard";
import { act, classes, fireEvent, renderWithProviders, screen, within } from "../../test/render";
import { TabBar } from "../tab-bar";
import { PageRefreshContext } from "./pull-to-refresh";
import { keyboardAvoidance, Screen } from "./screen";
import { ScreenFrameProvider } from "./screen-frame";
import { screenContentStyles, screenFooterContentStyles } from "./screen.styles";

const IPHONE = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, bottom: 34, left: 0, right: 0 },
};

/** Renders under a notched phone's safe area (the jest mock reads the provider's metrics). */
const onPhone = (ui: ReactElement) =>
  renderWithProviders(<SafeAreaProvider initialMetrics={IPHONE}>{ui}</SafeAreaProvider>);

/** A rendered element's classes, matched whole: "pt-4" never passes on "pt-4.5". */
const className = (testID: string) =>
  classes(screen.getByTestId(testID, { includeHiddenElements: true }).props.className);

describe("Screen", () => {
  it("lays its children on the midnight canvas, in the phone gutter", async () => {
    await renderWithProviders(
      <Screen testID="screen" header={<Text>Find your venue</Text>}>
        <Text>My selection</Text>
      </Screen>,
    );
    expect(screen.getByText("Find your venue")).toBeOnTheScreen();
    expect(screen.getByText("My selection")).toBeOnTheScreen();
    expect(className("screen")).toContain("bg-surface");
    expect(className("screen-content")).toEqual(
      expect.arrayContaining(["px-4.5", "md:px-8", "lg:px-10", "pt-4", "pb-10", "gap-4"]),
    );
    // The header is the column's first child, so it scrolls with the content.
    expect(screen.getByTestId("screen-content").children[0]).toBe(
      screen.getByText("Find your venue"),
    );
  });

  it("scrolls by default and keeps button taps working under the keyboard", async () => {
    await renderWithProviders(<Screen testID="screen" />);
    const scroll = screen.getByTestId("screen-scroll");
    expect(scroll).toHaveProp("keyboardShouldPersistTaps", "handled");
    expect(scroll.props.refreshControl).toBeUndefined();
    expect(screen.queryByTestId("screen-body")).toBeNull();
  });

  it("reads again when it is pulled down, turning until it is answered (D-464)", async () => {
    let end = (): void => undefined;
    const readAgain = jest.fn(() => new Promise<void>((resolve) => (end = resolve)));
    await renderWithProviders(
      <PageRefreshContext value={readAgain}>
        <Screen testID="screen" />
      </PageRefreshContext>,
    );
    const wheel = () => screen.getByTestId("screen-scroll").props.refreshControl.props;
    expect(wheel().refreshing).toBe(false);
    await act(async () => wheel().onRefresh());
    expect(readAgain).toHaveBeenCalledTimes(1);
    expect(wheel().refreshing).toBe(true);
    await act(async () => end());
    expect(wheel().refreshing).toBe(false);
  });

  it("fills the window without scrolling", async () => {
    await renderWithProviders(
      <Screen testID="screen" scroll={false}>
        <Text>Chat</Text>
      </Screen>,
    );
    expect(screen.queryByTestId("screen-scroll")).toBeNull();
    expect(screen.getByTestId("screen-body")).toBeOnTheScreen();
    expect(className("screen-content")).toContain("flex-1");
    expect(screen.getByText("Chat")).toBeOnTheScreen();
  });

  it("keeps the top safe area and the home indicator clear", async () => {
    await onPhone(<Screen testID="screen" />);
    expect(screen.getByTestId("screen-main")).toHaveStyle({ paddingTop: 47 });
    expect(screen.getByTestId("screen-inset")).toHaveStyle({ height: 34 });
  });

  it("pins a footer above the home indicator", async () => {
    const onPress = jest.fn();
    await onPhone(
      <Screen testID="screen" footer={<Text onPress={onPress}>Check availability</Text>}>
        <Text>Raj Niwas Palace</Text>
      </Screen>,
    );
    await fireEvent.press(screen.getByText("Check availability"));
    expect(onPress).toHaveBeenCalled();
    expect(className("screen-footer")).toEqual(
      expect.arrayContaining(["border-t", "border-subtle", "bg-surface"]),
    );
    const inset = screen.getByTestId("screen-footer").children.at(-1);
    expect(inset).toHaveStyle({ paddingBottom: 34 });
    // The footer takes the home indicator, so the content does not keep room for it as well.
    expect(screen.queryByTestId("screen-inset")).toBeNull();
    expect(className("screen-content")).toContain("pb-10");
  });

  it("closes a paper page with a cream footer, whose words take the card's ink", async () => {
    await onPhone(<Screen testID="screen" footerTone="cream" footer={<Text>From ₹18K</Text>} />);
    expect(className("screen-footer")).toEqual(
      expect.arrayContaining(["on-paper", "bg-surface-elevated", "border-t"]),
    );
    expect(className("screen-footer")).not.toContain("bg-surface");
    // The page around it stays the night canvas.
    expect(className("screen")).toContain("bg-surface");
  });

  it("raises the footer over the night as a paper card to write on", async () => {
    await onPhone(<Screen testID="screen" footerTone="paper" footer={<Text>Write</Text>} />);
    expect(className("screen-footer")).toEqual(
      expect.arrayContaining(["on-paper", "bg-surface", "rounded-t-2xl", "border-t-0"]),
    );
  });

  it("lets a page that opens on a picture run under the status bar and the home indicator", async () => {
    await onPhone(<Screen testID="screen" edges="bleed" />);
    expect(screen.getByTestId("screen-main")).toHaveStyle({ paddingTop: 0 });
    expect(screen.queryByTestId("screen-inset")).toBeNull();
  });

  it("puts the night behind the phone's clock once a page that opens on a picture has moved", async () => {
    await onPhone(<Screen testID="screen" edges="bleed" />);
    const scrollTo = (y: number) =>
      fireEvent.scroll(screen.getByTestId("screen-scroll"), {
        nativeEvent: { contentOffset: { x: 0, y } },
      });
    expect(screen.queryByTestId("screen-clock-strip")).toBeNull();
    await scrollTo(200);
    expect(className("screen-clock-strip")).toContain("bg-surface");
    expect(screen.getByTestId("screen-clock-strip")).toHaveStyle({ height: 47 });
    await scrollTo(0);
    expect(screen.queryByTestId("screen-clock-strip")).toBeNull();
  });

  it("still keeps a bleeding page's footer above the home indicator", async () => {
    await onPhone(<Screen testID="screen" edges="bleed" footer={<Text>From ₹18K</Text>} />);
    expect(screen.getByTestId("screen-footer").children.at(-1)).toHaveStyle({ paddingBottom: 34 });
  });

  it("docks the tab bar over the content and keeps room for it", async () => {
    const tabs = [
      { key: "home", label: "Home", icon: "home" },
      { key: "more", label: "More", icon: "menu" },
    ] as const;
    await renderWithProviders(
      <Screen
        testID="screen"
        tabBar={<TabBar items={tabs} activeKey="home" onSelect={() => undefined} testID="tabs" />}
      >
        <Text>Updates</Text>
      </Screen>,
    );
    // The bar lies over the stage, which shows round its corners; the content ends 96 above the edge:
    // the 72 bar and air above it.
    expect(screen.getByRole("tab", { name: "Home" })).toBeSelected();
    expect(className("tabs")).toContain("absolute");
    expect(className("screen-content")).toContain("pb-24");
    expect(className("screen-content")).not.toContain("pb-10");
    expect(classes(screenContentStyles({ room: "tabBar" }))).toContain("pb-24");
    // From 768 the chrome draws the navigation instead of the bar: no room kept for it.
    expect(classes(screenContentStyles({ room: "tabBar" }))).toContain("md:pb-10");
  });

  it("centres a reading column, and gives desktop pages the boards' frame", async () => {
    expect(classes(screenContentStyles({ width: "content" }))).toEqual(
      expect.arrayContaining(["max-w-3xl", "self-center"]),
    );
    // Under the portal's navigation (or none): the 1440 frame, 40 at the sides, lined up with the bar.
    for (const width of ["wide", "split"] as const) {
      expect(classes(screenContentStyles({ width, frame: "topNav" }))).toEqual(
        expect.arrayContaining(["max-w-frame", "self-center", "md:px-8", "lg:px-10", "md:pt-2"]),
      );
    }
    expect(classes(screenContentStyles({ width: "wide" }))).toContain("lg:px-10");
    // Beside the menu: the page fills the window, 32 at the sides and 30 at the top.
    const besideRail = classes(screenContentStyles({ width: "wide", frame: "rail" }));
    expect(besideRail).toEqual(expect.arrayContaining(["md:px-6", "lg:px-8", "md:pt-7.5"]));
    expect(besideRail).not.toContain("max-w-frame");
    expect(besideRail).not.toContain("self-center");
    expect(screenContentStyles({ width: "full" })).not.toContain("max-w");
    expect(classes(screenFooterContentStyles({ width: "content" }))).toContain("max-w-3xl");
    expect(classes(screenFooterContentStyles({ width: "wide", frame: "rail" }))).toEqual(
      expect.arrayContaining(["md:px-6", "lg:px-8"]),
    );
    await renderWithProviders(
      <Screen testID="screen" width="content" contentClassName="gap-6" className="pt-2" />,
    );
    expect(className("screen-content")).toContain("max-w-3xl");
    expect(className("screen-content")).toContain("gap-6");
    expect(className("screen-content")).not.toContain("gap-4");
    expect(className("screen")).toContain("pt-2");
  });

  it("reads its frame from the chrome around it", async () => {
    await renderWithProviders(
      <ScreenFrameProvider frame="rail">
        <Screen testID="screen" width="wide" />
      </ScreenFrameProvider>,
    );
    expect(className("screen-content")).toContain("lg:px-8");
    expect(className("screen-content")).not.toContain("max-w-frame");
  });

  it("keeps the footer above the keyboard, inside the avoiding view with the content", async () => {
    await renderWithProviders(
      <Screen testID="screen" footer={<Text>Send request</Text>}>
        <Text>Your details</Text>
      </Screen>,
    );
    const keyboard = screen.getByTestId("screen-keyboard");
    expect(within(keyboard).getByTestId("screen-footer")).toBeOnTheScreen();
    expect(within(keyboard).getByText("Your details")).toBeOnTheScreen();
    // The avoiding view lifts the footer, so iOS does not inset the scroll view as well.
    expect(screen.getByTestId("screen-scroll")).toHaveProp(
      "automaticallyAdjustKeyboardInsets",
      false,
    );
  });

  it("lets iOS inset a footer-less scroll view for the keyboard instead", async () => {
    await renderWithProviders(
      <Screen testID="screen">
        <Text>Your details</Text>
      </Screen>,
    );
    expect(screen.getByTestId("screen-scroll")).toHaveProp(
      "automaticallyAdjustKeyboardInsets",
      true,
    );
  });

  it("goes to a line the person added at the foot, and stays put when it first shows", async () => {
    const scrollToEnd = jest
      .spyOn(ScrollView.prototype, "scrollToEnd")
      .mockImplementation(() => undefined);
    scrollToEnd.mockClear();
    const page = (sent: number) => (
      <Screen followKey={sent} testID="screen">
        <Text>{`${sent} sent`}</Text>
      </Screen>
    );
    const grow = () => fireEvent(screen.getByTestId("screen-scroll"), "contentSizeChange", 0, 900);
    const { rerender } = await renderWithProviders(page(0));
    await grow();
    expect(scrollToEnd).not.toHaveBeenCalled();
    await rerender(page(1));
    // The line is not there yet: it comes with the page's new height.
    expect(scrollToEnd).not.toHaveBeenCalled();
    await grow();
    await grow();
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    scrollToEnd.mockRestore();
  });

  it("keeps its last line over the keyboard of somebody who starts to write, and no other time", async () => {
    mockFrames();
    const keyboard = mockKeyboard({ top: 500, bottom: 844, width: 390 });
    const scrollToEnd = jest
      .spyOn(ScrollView.prototype, "scrollToEnd")
      .mockImplementation(() => undefined);
    scrollToEnd.mockClear();
    const page = (started: number) => (
      <Screen followKey={started} testID="screen">
        <Text>Ritu asked you something</Text>
      </Screen>
    );
    const layOut = (height: number) =>
      fireEvent(screen.getByTestId("screen-scroll"), "layout", {
        persist: () => undefined,
        nativeEvent: { layout: { x: 0, y: 0, width: 390, height } },
      });
    const { rerender } = await renderWithProviders(page(0));
    await layOut(700);
    // The browser's window made smaller, say.
    await layOut(600);
    await nextFrame();
    expect(scrollToEnd).not.toHaveBeenCalled();
    await rerender(page(1));
    await layOut(320);
    // The page is told first and gets shorter after: asked now, iOS would stop at its old end.
    expect(scrollToEnd).not.toHaveBeenCalled();
    await nextFrame();
    expect(scrollToEnd).toHaveBeenCalledTimes(1);
    // On an iPhone the page is still getting shorter then, and has its real end once the keyboard rests.
    await keyboard.settle();
    expect(scrollToEnd).toHaveBeenCalledTimes(2);
    // The keyboard goes: they may have scrolled up to read.
    await layOut(600);
    await nextFrame();
    expect(scrollToEnd).toHaveBeenCalledTimes(2);
    jest.restoreAllMocks();
  });

  it("makes room for the keyboard one way per platform, never twice", () => {
    // iOS: its own scroll insets for a plain scrolling form; padding when a footer or a fixed screen
    // needs lifting.
    expect(keyboardAvoidance("ios", true, false)).toEqual({
      behavior: "padding",
      enabled: false,
      adjustScrollInsets: true,
    });
    expect(keyboardAvoidance("ios", true, true)).toMatchObject({
      enabled: true,
      behavior: "padding",
    });
    expect(keyboardAvoidance("ios", false, false)).toMatchObject({
      enabled: true,
      adjustScrollInsets: false,
    });
    // Android's edge-to-edge window no longer resizes for the keyboard: padding lifts it all.
    expect(keyboardAvoidance("android", true, false)).toEqual({
      behavior: "padding",
      enabled: true,
      adjustScrollInsets: false,
    });
    // The browser resizes its own viewport.
    expect(keyboardAvoidance("web", true, true)).toMatchObject({ enabled: false });
  });
});
