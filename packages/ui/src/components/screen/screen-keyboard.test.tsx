import { Platform, StyleSheet, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { mockKeyboard } from "../../test/keyboard";
import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { Screen } from "./screen";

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
