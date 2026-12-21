import { renderWithProviders, screen } from "../../test/render";
import { ArchImage } from "./arch-image";

describe("ArchImage", () => {
  it("names the drawing after the place, never after a hotel", async () => {
    await renderWithProviders(
      <ArchImage scene="lake" place="Udaipur" width={106} height={118} edge="gold" />,
    );
    expect(screen.getByRole("image", { name: "Illustration of Udaipur" })).toBeOnTheScreen();
  });

  it("is decoration without a place", async () => {
    await renderWithProviders(<ArchImage scene="invite" width={110} height={122} />);
    expect(screen.queryByRole("image")).toBeNull();
  });

  it("shows a photograph instead of the drawing when there is one", async () => {
    await renderWithProviders(
      <ArchImage
        scene="lake"
        source={{ uri: "https://media.example/raj.webp" }}
        alt="The courtyard at dusk"
        width={106}
        height={118}
      />,
    );
    expect(screen.getByLabelText("The courtyard at dusk")).toBeOnTheScreen();
    expect(screen.queryByLabelText(/Illustration/)).toBeNull();
  });
});
