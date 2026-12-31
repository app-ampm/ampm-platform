import { Button } from "@ampm/ui";

import { fireEvent, renderWithProviders, screen } from "../test/render";
import { ActionBanner } from "./action-banner";

describe("ActionBanner", () => {
  it("says what needs someone in gold, and carries the button that answers it", async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <ActionBanner
        icon="phone"
        title="Call Rohit today"
        action={
          <Button variant="ink" onPress={onPress}>
            Add how it went
          </Button>
        }
        testID="banner"
      >
        Pick when to call again.
      </ActionBanner>,
    );
    expect(screen.getByTestId("banner").props.className).toContain("on-ivory bg-surface");
    expect(screen.getByText("Pick when to call again.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Add how it went" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("can only tell, with no sentence and no button", async () => {
    await renderWithProviders(<ActionBanner icon="phone" title="Call Rohit today" />);
    expect(screen.getByText("Call Rohit today")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
