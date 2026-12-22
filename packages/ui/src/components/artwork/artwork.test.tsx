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

  // A wide card shows a slice of a drawing. The middle of the haveli is a wall between two strips of plain
  // sky, which looks like a picture too narrow for its card: its domes and its stars are at the top.
  it.each([
    ["haveli", undefined, "0%"],
    ["lake", undefined, "50%"],
    ["haveli", { left: "50%", top: "42%" }, "42%"],
  ] as const)(
    "keeps what the %s is about when it is cropped (held at %j)",
    async (name, at, top) => {
      await renderWithProviders(<Artwork name={name} position={at} testID="art" />);
      const [drawing] = screen.getByTestId("art", { includeHiddenElements: true }).children;
      expect(drawing).toHaveProperty("props.contentPosition", { left: "50%", top });
    },
  );

  it("bundles every drawing in the folder under its own name", () => {
    const files = readdirSync(ART_DIR).map((file) => file.replace(".svg", ""));
    expect(Object.keys(art).sort()).toEqual(files.sort());
    expect(existsSync(join(ART_DIR, "lake.svg"))).toBe(true);
  });
});
