import { Text, useWindowDimensions } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { classes, fireEvent, render, screen } from "../../test/render";
import { ThemeProvider } from "../../theme/theme-provider";
import { ToastProvider, useToast } from "../toast";
import { Sheet } from "./sheet";

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const IPHONE = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, bottom: 34, left: 0, right: 0 },
};
/** A toast of one line with the 8 above and below it. */
const TOAST_HEIGHT = 64;

function NoteSheet() {
  const toasts = useToast();
  return (
    <Sheet open onClose={() => undefined} title="Note" testID="sheet">
      <Text onPress={() => toasts.show({ title: "We couldn’t save it", tone: "danger" })}>
        Save
      </Text>
    </Sheet>
  );
}

async function failAt(width: number) {
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height: 844, scale: 2, fontScale: 1 });
  await render(
    <SafeAreaProvider initialMetrics={IPHONE}>
      <ThemeProvider initialPreference="dark">
        <ToastProvider>
          <NoteSheet />
        </ToastProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  await fireEvent.press(screen.getByText("Save"));
  await fireEvent(screen.getByTestId("toast-viewport"), "layout", {
    nativeEvent: { layout: { x: 0, y: 47, width, height: TOAST_HEIGHT } },
  });
}

const room = () => screen.getByTestId("sheet-toast-room", { includeHiddenElements: true });

// Paper on paper: over a form that reaches the top, a toast would pass for its title, and its cross for
// the form's.
describe("Sheet under a toast", () => {
  it("keeps a tall sheet below it, and takes the room back once it is closed", async () => {
    await failAt(390);
    // The sheet already stops at the clock, 47 down.
    expect(room()).toHaveStyle({ minHeight: TOAST_HEIGHT });
    expect(classes(screen.getByTestId("sheet-panel").props.className)).toContain("shrink");
    await fireEvent.press(screen.getByRole("button", { name: "Dismiss" }));
    expect(room()).toHaveStyle({ minHeight: 0 });
  });

  it("does so for a dialog, whose own margin of 24 counts", async () => {
    await failAt(1024);
    expect(room()).toHaveStyle({ minHeight: 47 + TOAST_HEIGHT - 24 });
  });
});
