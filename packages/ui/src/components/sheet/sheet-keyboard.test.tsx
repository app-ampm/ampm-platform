import { Platform, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { mockKeyboard } from "../../test/keyboard";
import { classes, fireEvent, renderWithProviders, screen, within } from "../../test/render";
import { Input } from "../input";
import { Sheet, type SheetProps } from "./sheet";

const IPHONE = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, bottom: 34, left: 0, right: 0 },
};
/** An iPhone's keyboard: 336 tall, so its top edge is 508 down a window of 844. */
const KEYBOARD_TOP = 508;
const HIDDEN_TOO = { includeHiddenElements: true };

/** A form's sheet on that iPhone, measured as the phone measures it: from the clock down. */
async function openSheet(props: Partial<SheetProps> = {}) {
  await renderWithProviders(
    <SafeAreaProvider initialMetrics={IPHONE}>
      <Sheet
        open
        onClose={() => undefined}
        title="Add a place"
        testID="sheet"
        footer={<Text>Add place</Text>}
        {...props}
      >
        <Input label="Description" value="" onChangeText={() => undefined} />
      </Sheet>
    </SafeAreaProvider>,
  );
  await fireEvent(screen.getByTestId("sheet-keyboard"), "layout", {
    persist: () => undefined,
    nativeEvent: { layout: { x: 0, y: 47, width: 390, height: 797 } },
  });
}

describe("Sheet and a phone's keyboard", () => {
  let keyboard: ReturnType<typeof mockKeyboard>;
  beforeEach(() => {
    keyboard = mockKeyboard({ top: KEYBOARD_TOP, bottom: 844, width: 390 });
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(["auto", "half", "full"] as const)(
    "lifts a sheet (%s) above it, the form and its button together, and lets it down again",
    async (size) => {
      await openSheet({ size });
      const room = screen.getByTestId("sheet-keyboard");
      expect(within(room).getByTestId("sheet-panel")).toBeOnTheScreen();
      expect(within(room).getByText("Add place")).toBeOnTheScreen();
      expect(room).toHaveStyle({ paddingBottom: 0 });

      await keyboard.show();
      // All but the 34 the panel keeps for the home indicator, which the keyboard covers.
      expect(room).toHaveStyle({ paddingBottom: 844 - KEYBOARD_TOP - 34 });
      await keyboard.hide();
      expect(room).toHaveStyle({ paddingBottom: 0 });
    },
  );

  it("does so on Android too", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await openSheet();
    await keyboard.show();
    expect(screen.getByTestId("sheet-keyboard")).toHaveStyle({
      paddingBottom: 844 - KEYBOARD_TOP - 34,
    });
  });

  it("still stops below the clock while the keyboard is up", async () => {
    await openSheet({ size: "full" });
    await keyboard.show();
    expect(screen.getByTestId("sheet-room")).toHaveStyle({ paddingTop: 47 });
    expect(classes(screen.getByTestId("sheet-panel").props.className)).toContain("h-full");
  });

  it("keeps the scrim over the whole page, and a press beside the panel reaching it", async () => {
    await openSheet();
    const room = screen.getByTestId("sheet-keyboard");
    expect(within(room).queryByTestId("sheet-scrim", HIDDEN_TOO)).toBeNull();
    expect(room).toHaveProp("pointerEvents", "box-none");
  });
});
