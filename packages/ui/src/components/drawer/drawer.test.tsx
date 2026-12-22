import { Text } from "react-native";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { Drawer } from "./drawer";

describe("Drawer", () => {
  it("renders nothing while closed", async () => {
    await renderWithProviders(
      <Drawer open={false} onClose={() => undefined} title="Menu">
        <Text>The menu</Text>
      </Drawer>,
    );
    expect(screen.queryByText("The menu")).toBeNull();
  });

  it("holds its content as a modal panel, and closes from the scrim and Android's back", async () => {
    const onClose = jest.fn();
    await renderWithProviders(
      <Drawer open onClose={onClose} title="Menu" testID="menu">
        <Text>The menu</Text>
      </Drawer>,
    );
    expect(screen.getByText("The menu")).toBeOnTheScreen();
    expect(screen.getByTestId("menu-panel").props.accessibilityViewIsModal).toBe(true);
    await fireEvent.press(screen.getByTestId("menu-scrim", { includeHiddenElements: true }));
    await fireEvent(screen.getByTestId("menu"), "requestClose");
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
