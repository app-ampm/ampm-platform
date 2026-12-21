import { renderWithProviders, screen } from "../../test/render";
import { PhotoPlaceholder } from "./photo-placeholder";

describe("PhotoPlaceholder", () => {
  it("is named after the place it draws", async () => {
    await renderWithProviders(<PhotoPlaceholder scene="lake" place="Udaipur" />);
    expect(screen.getByRole("image", { name: "Illustration of Udaipur" })).toBeOnTheScreen();
  });

  it("is decoration without a place, and never carries a caption", async () => {
    await renderWithProviders(<PhotoPlaceholder scene="sangeet" testID="photo" />);
    expect(screen.queryByRole("image")).toBeNull();
    expect(screen.queryByText(/./)).toBeNull();
    expect(screen.getByTestId("photo", { includeHiddenElements: true }).props["aria-hidden"]).toBe(
      true,
    );
  });
});
