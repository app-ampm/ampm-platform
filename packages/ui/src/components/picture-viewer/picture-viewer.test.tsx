import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { Text } from "../text";
import { PictureViewer } from "./picture-viewer";

const onClose = jest.fn();
const show = async (open: boolean) =>
  renderWithProviders(
    <PictureViewer
      open={open}
      onClose={onClose}
      source={{ uri: "https://example.com/stage.jpg" }}
      alt="The sangeet stage"
      caption="Seen from the lawn"
      testID="viewer"
    >
      <Text>Take it off</Text>
    </PictureViewer>,
  );

describe("PictureViewer", () => {
  it("shows the picture whole, then larger, then whole again", async () => {
    await show(true);
    expect(screen.getByLabelText("The sangeet stage")).toBeOnTheScreen();
    expect(screen.getByText("Seen from the lawn")).toBeOnTheScreen();
    expect(screen.getByText("Take it off")).toBeOnTheScreen();
    const down = screen.getByTestId("picture-viewer-down");
    expect(down.props.scrollEnabled).toBe(false);
    await fireEvent.press(screen.getByRole("button", { name: "Make it larger" }));
    expect(screen.getByTestId("picture-viewer-down").props.scrollEnabled).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Show all of it" }));
    expect(screen.getByTestId("picture-viewer-down").props.scrollEnabled).toBe(false);
  });

  it("closes from its cross", async () => {
    await show(true);
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("draws nothing while it is closed", async () => {
    await show(false);
    expect(screen.queryByLabelText("The sangeet stage")).toBeNull();
  });
});
