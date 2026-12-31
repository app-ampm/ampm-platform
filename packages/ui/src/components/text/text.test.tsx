import { StyleSheet } from "react-native";

import { renderWithProviders, screen } from "../../test/render";
import { Text } from "./text";
import { textStyles } from "./text.styles";

describe("Text", () => {
  it("renders its children", async () => {
    await renderWithProviders(<Text>Hotels</Text>);
    expect(screen.getByText("Hotels")).toBeOnTheScreen();
  });

  it("announces headings as headers and body as plain text", async () => {
    await renderWithProviders(
      <>
        <Text variant="heading">Section</Text>
        <Text>Body</Text>
      </>,
    );
    expect(screen.getByRole("header", { name: "Section" })).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Body" })).toBeNull();
  });

  it("maps variants, tones and weights to Dusk token classes", () => {
    expect(textStyles({ variant: "title" })).toContain("font-display");
    expect(textStyles({ variant: "eyebrow" })).not.toContain("uppercase");
    expect(textStyles({ variant: "data" })).toContain("tabular-nums");
    for (const variant of ["hero", "display", "title", "heading", "stat", "quote"] as const)
      expect(textStyles({ variant })).toContain("lining-nums");
    expect(textStyles({ variant: "greeting" })).toContain("font-devanagari");
    // Never red: pale gold on obsidian, obsidian on ivory, and the words say it.
    expect(textStyles({ tone: "danger" })).toContain("text-alert");
    expect(textStyles({ tone: "accent" })).toContain("text-accent");
    expect(textStyles({ weight: "semibold" })).toContain("font-sans-semibold");
    expect(textStyles({ weight: "semibold" })).not.toContain("font-sans ");
  });

  it("never bolds the display face, and sets body text in its own tone", async () => {
    await renderWithProviders(
      <>
        <Text variant="title" weight="bold">
          Welcome back
        </Text>
        <Text>Paragraph</Text>
        <Text variant="eyebrow">Label</Text>
      </>,
    );
    expect(screen.getByText("Welcome back").props.className).not.toContain("font-sans-bold");
    expect(screen.getByText("Paragraph").props.className).toContain("text-body");
    expect(screen.getByText("Label").props.className).toContain("text-muted");
  });

  it("keeps tabular digits on native for data", async () => {
    await renderWithProviders(<Text variant="data">₹16,000–24,000</Text>);
    expect(JSON.stringify(screen.getByText("₹16,000–24,000").props.style)).toContain(
      "tabular-nums",
    );
  });

  // NativeWind drops the tabular-nums class on native; a caller asking for it gets fontVariant.
  it("keeps tabular digits on native wherever the class asks for them", async () => {
    await renderWithProviders(
      <>
        <Text variant="title" className="text-right tabular-nums">
          ₹50,000
        </Text>
        <Text variant="caption">200 hotels</Text>
        <Text className="web:tabular-nums">12</Text>
      </>,
    );
    // A headline's digits stand on the line as well.
    expect(StyleSheet.flatten(screen.getByText("₹50,000").props.style)).toEqual({
      fontVariant: ["lining-nums", "tabular-nums"],
    });
    expect(StyleSheet.flatten(screen.getByText("200 hotels").props.style)).toBeUndefined();
    expect(StyleSheet.flatten(screen.getByText("12").props.style)).toBeUndefined();
  });
});
