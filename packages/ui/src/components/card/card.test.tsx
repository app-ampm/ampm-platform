import { createRef, type ComponentRef } from "react";
import { Text, type View } from "react-native";

import { classes, fireEvent, renderWithProviders, screen } from "../../test/render";
import { Card } from "./card";
import { cardFrameStyles, cardStyles } from "./card.styles";

describe("Card", () => {
  it("is a plain surface without onPress", async () => {
    await renderWithProviders(
      <Card testID="card">
        <Text>Taj Lake Palace</Text>
      </Card>,
    );
    expect(screen.getByTestId("card")).toBeOnTheScreen();
    expect(screen.getByText("Taj Lake Palace")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("becomes a button with onPress", async () => {
    const onPress = jest.fn();
    await renderWithProviders(
      <Card onPress={onPress} accessibilityLabel="Open Taj Lake Palace">
        <Text>Taj Lake Palace</Text>
      </Card>,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Open Taj Lake Palace" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("is a solid night card without an outline by default", async () => {
    await renderWithProviders(
      <Card testID="card">
        <Text>Raj Niwas Palace</Text>
      </Card>,
    );
    const card = classes(screen.getByTestId("card").props.className);
    expect(card).toEqual(
      expect.arrayContaining(["on-night", "bg-surface-elevated", "rounded-xl", "p-4.5", "flex"]),
    );
    expect(card.filter((name) => name.startsWith("border"))).toEqual([]);
  });

  // The scope beside the fill is what keeps text readable: the classes inside a card never change.
  it("sets each colour with its scope", () => {
    for (const [tone, scope] of [
      ["ivory", "on-paper"],
      ["gold", "on-paper"],
      ["figure", "on-gold"],
      ["peacock", "on-peacock"],
      ["mehendi", "on-mehendi"],
      ["haldi", "on-haldi"],
      ["sangeet", "on-sangeet"],
      ["wedding", "on-wedding"],
    ] as const)
      expect(classes(cardStyles({ tone }))).toEqual(expect.arrayContaining([scope, "bg-surface"]));
  });

  it("draws what was a paper card as a panel, and the chosen card with a gold line", () => {
    const panel = ["on-night", "bg-surface-elevated"];
    for (const tone of ["night", "paper"] as const)
      expect(classes(cardStyles({ tone }))).toEqual(expect.arrayContaining(panel));
    expect(classes(cardFrameStyles({ tone: "paper", selected: true }))).toEqual(
      expect.arrayContaining(["border", "border-brand", "bg-surface-inset"]),
    );
  });

  it("steps in from its card when nested, and is dashed when internal", () => {
    const nested = classes(cardStyles({ tone: "flat" }));
    expect(nested).toEqual(expect.arrayContaining(["bg-surface-inset", "rounded"]));
    expect(nested.filter((name) => name.startsWith("on-"))).toEqual([]);
    expect(classes(cardStyles({ tone: "internal" }))).toEqual(
      expect.arrayContaining(["border-dashed", "bg-internal"]),
    );
  });

  it("maps padding, hover and focus to tokens, with no blur or shadow", () => {
    expect(cardFrameStyles({ padding: "sm" })).toContain("px-3.5");
    expect(cardFrameStyles({ padding: "none" })).toContain("p-0");
    const pressable = cardFrameStyles({ pressable: true });
    expect(pressable).toContain("web:hover:bg-surface-inset");
    expect(pressable).toContain("web:focus-visible:shadow-halo");
    expect(cardFrameStyles()).not.toContain("web:hover");
    for (const tone of ["night", "paper", "peacock", "gold", "flat", "internal"] as const)
      expect(cardStyles({ tone })).not.toMatch(/shadow|blur/);
  });

  it("passes the caller's classes through", async () => {
    await renderWithProviders(<Card testID="card" className="flex-1 md:p-7" />);
    expect(screen.getByTestId("card").props.className).toContain("md:p-7");
  });

  it("forwards its ref, pressable or not", async () => {
    const pressable = createRef<ComponentRef<typeof View>>();
    const plain = createRef<ComponentRef<typeof View>>();
    await renderWithProviders(
      <>
        <Card ref={pressable} onPress={jest.fn()} accessibilityLabel="Open" />
        <Card ref={plain} />
      </>,
    );
    expect(pressable.current).not.toBeNull();
    expect(plain.current).not.toBeNull();
  });
});
