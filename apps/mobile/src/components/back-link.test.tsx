import { fireEvent, renderWithProviders, screen } from "../test/render";
import { BackLink } from "./back-link";

describe("BackLink", () => {
  it("is a link that says where it goes, and goes there", async () => {
    const onPress = jest.fn();
    await renderWithProviders(<BackLink label="All places" onPress={onPress} testID="up" />);
    const link = screen.getByRole("link", { name: "All places" });
    expect(link).toBe(screen.getByTestId("up"));
    // 44 high, whatever its words measure.
    expect(String(link.props.className)).toContain("min-h-touch");
    await fireEvent.press(link);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
