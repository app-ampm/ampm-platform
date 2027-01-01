import { Text as PlainText } from "react-native";

import { PHOTO_FRAMES, PHOTO_NAMES } from "../../lib/photos";
import { classes, renderWithProviders, screen, within } from "../../test/render";
import { Text } from "../text";
import { Photo } from "./photo";
import { PhotoFade } from "./photo-fade";
import { photoFiles } from "./photo-files";
import { PhotoHero } from "./photo-hero";
import { PhotoPanel } from "./photo-panel";

const HIDDEN = { includeHiddenElements: true };

describe("Photo", () => {
  it("is decoration unless it is named", async () => {
    const { rerender } = await renderWithProviders(<Photo name="lake" />);
    expect(screen.getByTestId("photo-lake", HIDDEN).props["aria-hidden"]).toBe(true);
    expect(screen.queryByRole("image")).toBeNull();
    await rerender(<Photo name="lake" label="The palace on the lake" />);
    expect(screen.getByRole("image", { name: "The palace on the lake" })).toBeOnTheScreen();
  });

  it("is held on what it is about, or where the page asks", async () => {
    const { rerender } = await renderWithProviders(<Photo name="pavilion2" />);
    const held = () => screen.getByTestId("photo-pavilion2", HIDDEN).children[0];
    expect(held()).toHaveProperty("props.contentPosition", { left: "30%", top: "50%" });
    await rerender(<Photo name="pavilion2" frame={{ left: 50, top: 60 }} />);
    expect(held()).toHaveProperty("props.contentPosition", { left: "50%", top: "60%" });
  });

  it("is darkened only where words stand on it", async () => {
    const { rerender } = await renderWithProviders(<Photo name="lake" />);
    expect(screen.queryByTestId("photo-fade", HIDDEN)).toBeNull();
    await rerender(<Photo name="lake" fade="card" />);
    expect(screen.getByTestId("photo-fade", HIDDEN).props.pointerEvents).toBe("none");
  });

  it("has a fade that grows with it: an iPhone keeps a shape in per cent as large as it first drew it", async () => {
    await renderWithProviders(<PhotoFade name="phone" side />);
    const [drawing] = screen.getByTestId("photo-fade", HIDDEN).children;
    if (!drawing || typeof drawing === "string") throw new Error("the fade draws nothing");
    const fills = drawing.queryAll(({ type }) => type === "RNSVGRect");
    expect(fills).toHaveLength(2);
    for (const fill of fills) expect(fill.props).toMatchObject({ width: 100, height: 100 });
    expect(drawing.props).toMatchObject({ vbWidth: 100, vbHeight: 100, align: "none" });
  });

  it("bundles every photograph by its name", () => {
    expect(Object.keys(photoFiles).sort()).toEqual([...PHOTO_NAMES].sort());
    expect(Object.keys(PHOTO_FRAMES).sort()).toEqual([...PHOTO_NAMES].sort());
  });
});

describe("PhotoHero", () => {
  it("puts the words over the photograph and its fade, and the controls over its top", async () => {
    await renderWithProviders(
      <PhotoHero photo="mandap" top={<PlainText>Back</PlainText>} testID="hero">
        <Text accessibilityRole="header">Ananya and Kabir</Text>
      </PhotoHero>,
    );
    const hero = within(screen.getByTestId("hero"));
    expect(hero.getByTestId("photo-mandap", HIDDEN)).toBeOnTheScreen();
    expect(hero.getByTestId("photo-fade", HIDDEN)).toBeOnTheScreen();
    expect(hero.getByRole("header", { name: "Ananya and Kabir" })).toBeOnTheScreen();
    expect(hero.getByText("Back")).toBeOnTheScreen();
  });

  it("takes a picture of the record's own in place of a photograph", async () => {
    await renderWithProviders(
      <PhotoHero photo={{ picture: <PlainText>its own</PlainText> }}>
        <Text>Raj Niwas Palace</Text>
      </PhotoHero>,
    );
    expect(screen.getByText("its own")).toBeOnTheScreen();
    expect(screen.queryByTestId(/^photo-(?!fade)/, HIDDEN)).toBeNull();
  });
});

describe("PhotoPanel", () => {
  it("writes the name on a plain panel, which a screen reader has read already", async () => {
    await renderWithProviders(<PhotoPanel name="Raj Niwas Palace" testID="panel" />);
    expect(screen.queryByText("Raj Niwas Palace")).toBeNull();
    expect(screen.getByText("Raj Niwas Palace", HIDDEN)).toBeOnTheScreen();
    const panel = classes(screen.getByTestId("panel", HIDDEN).props.className);
    expect(panel).toContain("bg-surface-inset");
  });

  it("shows the first letter where the name doesn't fit", async () => {
    await renderWithProviders(<PhotoPanel name="The Leela Palace" isSmall className="h-12 w-14" />);
    expect(screen.getByText("L", HIDDEN)).toBeOnTheScreen();
    expect(screen.queryByText("The Leela Palace", HIDDEN)).toBeNull();
  });
});
