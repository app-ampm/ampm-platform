import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { renderWithProviders, screen } from "../../test/render";
import { art } from "./art";
import { Artwork } from "./artwork";

const ART_DIR = join(__dirname, "../../../assets/art");

describe("Artwork", () => {
  it("is decoration unless it is named", async () => {
    await renderWithProviders(<Artwork name="peacock" testID="art" />);
    const frame = screen.getByTestId("art", { includeHiddenElements: true });
    expect(frame.props["aria-hidden"]).toBe(true);
    expect(screen.queryByRole("image")).toBeNull();
  });

  it("is an image with its name when it has one", async () => {
    await renderWithProviders(<Artwork name="lake" label="Illustration of Udaipur" />);
    expect(screen.getByRole("image", { name: "Illustration of Udaipur" })).toBeOnTheScreen();
  });

  it("bundles every drawing in the folder under its own name", () => {
    const files = readdirSync(ART_DIR).map((file) => file.replace(".svg", ""));
    expect(Object.keys(art).sort()).toEqual(files.sort());
    expect(existsSync(join(ART_DIR, "lake.svg"))).toBe(true);
  });
});
