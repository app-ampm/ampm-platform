import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@ampm/ui";

import { fireEvent, renderWithProviders, screen } from "../test/render";
import { TopStripFrame } from "./top-strip-frame";

/** A screen as it finds the window: how much room to keep at the top. */
function Screen() {
  const { top } = useSafeAreaInsets();
  return <Text testID="room">{top}</Text>;
}

const frame = (isShown: boolean) => (
  <TopStripFrame strip={isShown ? <Text>No signal</Text> : null}>
    <Screen />
  </TopStripFrame>
);

const room = (): number => Number(screen.getByTestId("room").props.children);

describe("TopStripFrame", () => {
  it("lies over the screens, which keep its height clear and still begin at the window's top", async () => {
    const view = await renderWithProviders(frame(false));
    const statusBar = room();
    await view.rerender(frame(true));
    const strip = screen.getByTestId("top-strip");
    expect(strip.props.className).toContain("absolute");
    await fireEvent(strip, "layout", { nativeEvent: { layout: { height: 102 } } });
    expect(room()).toBe(102);
    await view.rerender(frame(false));
    expect(room()).toBe(statusBar);
  });
});
