import { Platform, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { focusIn, mockFrames, mockKeyboard, nextFrame } from "../../test/keyboard";
import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { Screen } from "../screen";
import { Sheet } from "../sheet";
import { FormArea } from "./form-area";

/** A phone 844 tall whose page shows 700 from the clock down; the keyboard leaves 461 of that. */
const PHONE = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, bottom: 34, left: 0, right: 0 },
};
const KEYBOARD_TOP = 508;
const ROOM = KEYBOARD_TOP - 47;
const CLEAR = 16;

/** Where the box being typed in, and the form it is in, stand in the page as the phone would measure them. */
const NOTE = { field: { y: 700, height: 120 }, form: { y: 600, height: 330 } };
let standing = NOTE;
let scrollTo: jest.SpyInstance;
let keyboard: ReturnType<typeof mockKeyboard>;

type Measured = (x: number, y: number, width: number, height: number) => void;
const measuredAs =
  (which: keyof typeof NOTE) =>
  (...args: unknown[]) =>
    (args[1] as Measured)(0, standing[which].y, 390, standing[which].height);

const page = () => screen.getByTestId("page-scroll");
const layOut = (list: ReturnType<typeof page>, height: number) =>
  fireEvent(list, "layout", {
    persist: () => undefined,
    nativeEvent: { layout: { x: 0, y: 0, width: 390, height } },
  });
const grow = (height: number) => fireEvent(page(), "contentSizeChange", 390, height);
const scrolledTo = (y: number) =>
  fireEvent(page(), "scroll", { nativeEvent: { contentOffset: { x: 0, y } } });
const typeIn = async (box: string) => {
  await focusIn(screen.getByText(box));
  await nextFrame();
};
/** What brings the foot of the form just above the keyboard. */
const toButton = ({ form }: typeof NOTE) => form.y + form.height + CLEAR - ROOM;

async function openPage() {
  await renderWithProviders(
    <SafeAreaProvider initialMetrics={PHONE}>
      <Screen testID="page">
        <Text>Search</Text>
        <FormArea gap={3}>
          <Text>Note</Text>
        </FormArea>
        <FormArea>
          <Text>Visit</Text>
        </FormArea>
      </Screen>
    </SafeAreaProvider>,
  );
  await grow(1600);
  await layOut(page(), 700);
}

beforeEach(() => {
  standing = NOTE;
  keyboard = mockKeyboard({ top: KEYBOARD_TOP, bottom: 844, width: 390 });
  mockFrames();
  scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo").mockImplementation(() => undefined);
  // React Native's own stand-in for a scroll view is one mock for every test: restoring keeps its calls.
  scrollTo.mockClear();
  jest.spyOn(ScrollView.prototype, "getInnerViewRef").mockReturnValue({} as never);
  jest
    .spyOn(ScrollView.prototype, "measureInWindow")
    .mockImplementation((...args: unknown[]) => (args[0] as Measured)(0, 47, 390, 700));
  jest.spyOn(View.prototype, "measureLayout").mockImplementation(measuredAs("form"));
  jest.spyOn(TextInput.State, "currentlyFocusedInput").mockReturnValue({
    measureLayout: measuredAs("field"),
  } as unknown as ReturnType<typeof TextInput.State.currentlyFocusedInput>);
});
afterEach(() => jest.restoreAllMocks());

describe("FormArea on a page, and a phone's keyboard", () => {
  it("brings up the button of the form being typed in", async () => {
    await openPage();
    await keyboard.show();
    await typeIn("Note");
    expect(scrollTo).toHaveBeenLastCalledWith({ y: toButton(NOTE), animated: true });
  });

  it("brings up the next form's when that one is typed in after it", async () => {
    await openPage();
    await keyboard.show();
    await typeIn("Note");
    await scrolledTo(toButton(NOTE));
    standing = { field: { y: 1100, height: 50 }, form: { y: 1000, height: 260 } };
    await typeIn("Visit");
    expect(scrollTo).toHaveBeenLastCalledWith({ y: toButton(standing), animated: true });
  });

  it("forgets the form for a box outside it", async () => {
    await openPage();
    await keyboard.show();
    await typeIn("Note");
    standing = { field: { y: 560, height: 48 }, form: NOTE.form };
    await typeIn("Search");
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 560 + 48 + CLEAR - ROOM, animated: true });
  });

  it("shows a long form from the box being typed in down to the button", async () => {
    standing = { field: { y: 1000, height: 50 }, form: { y: 400, height: 800 } };
    await openPage();
    await keyboard.show();
    await typeIn("Note");
    expect(scrollTo).toHaveBeenLastCalledWith({ y: toButton(standing), animated: true });
  });

  it("goes no further than the box while the button is too far below it to show with it", async () => {
    standing = { field: { y: 500, height: 50 }, form: { y: 400, height: 800 } };
    await openPage();
    await keyboard.show();
    await typeIn("Note");
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 500 + 50 + CLEAR - ROOM, animated: true });
  });

  it("keeps the button in sight as the words grow, even past what the page can show", async () => {
    await openPage();
    await keyboard.show();
    await typeIn("Note");
    await scrolledTo(toButton(NOTE));
    for (const lines of [1, 2, 20]) {
      const height = lines * 24;
      standing = {
        field: { y: 700, height: 120 + height },
        form: { y: 600, height: 330 + height },
      };
      await grow(1600 + height);
      expect(scrollTo).toHaveBeenLastCalledWith({ y: toButton(standing), animated: false });
      await scrolledTo(toButton(standing));
    }
  });

  it("does so on Android too, and leaves it a box that is in no form", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await openPage();
    await typeIn("Search");
    await layOut(page(), ROOM);
    await nextFrame();
    expect(scrollTo).not.toHaveBeenCalled();
    await typeIn("Note");
    expect(scrollTo).toHaveBeenLastCalledWith({ y: toButton(NOTE), animated: true });
  });

  it("leaves a browser to itself", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    await openPage();
    await typeIn("Note");
    await layOut(page(), ROOM);
    await nextFrame();
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe("A pop-up's button and a phone's keyboard", () => {
  const list = () => screen.getByTestId("sheet-scroll");
  /** A pop-up 900 long, in which the keyboard leaves 400 to see. */
  async function openSheet(footer?: string) {
    await renderWithProviders(
      <SafeAreaProvider initialMetrics={PHONE}>
        <Sheet
          open
          onClose={() => undefined}
          title="New lead"
          testID="sheet"
          footer={footer ? <Text>{footer}</Text> : undefined}
        >
          <Text>Looking for</Text>
        </Sheet>
      </SafeAreaProvider>,
    );
    await fireEvent(list(), "contentSizeChange", 390, 900);
    await layOut(list(), 700);
    await keyboard.show();
    await typeIn("Looking for");
    await layOut(list(), 400);
    await nextFrame();
  }

  it.each(["ios", "android"] as const)("brings it up from the end of it on %s", async (os) => {
    jest.replaceProperty(Platform, "OS", os);
    await openSheet();
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 900 + CLEAR - 400, animated: true });
  });

  it("brings up the box alone where the button stands below what scrolls", async () => {
    await openSheet("Add lead");
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 700 + 120 + CLEAR - 400, animated: true });
  });
});
