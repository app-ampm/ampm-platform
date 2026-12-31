import { View } from "react-native";

import { renderWithProviders, screen } from "../../test/render";
import {
  DEEP_PEACOCK,
  drawSurfaces,
  GOLD,
  MIDNIGHT,
  NIGHT_CARD,
  PEACOCK,
  PEARL,
} from "../../test/surfaces";
import { Button, type ButtonProps } from "./button";
import type { ButtonVariant } from "./button.styles";

const button = (props: ButtonProps) => (
  <Button accessibilityLabel="The button" testID="button" {...props}>
    Save
  </Button>
);
const drawn = () => screen.getByTestId("button");

/** Each variant's fill on night; an outline or plain words have none. */
const FILL: Partial<Record<ButtonVariant, string>> = {
  primary: GOLD,
  highlight: DEEP_PEACOCK,
  here: PEACOCK,
  ink: MIDNIGHT,
  night: NIGHT_CARD,
  paper: PEARL,
};
const SOLID = ["ink", "night", "paper"] as const;
const PLAIN = [
  "primary",
  "secondary",
  "highlight",
  "here",
  "ghost",
  "link",
  "destructive",
] as const;

describe("Button as a phone draws it", () => {
  beforeEach(drawSurfaces);
  afterEach(() => jest.restoreAllMocks());

  it.each(PLAIN.flatMap((from) => SOLID.map((to) => [from, to] as const)))(
    "stays the same button when it turns from %s to %s, and back",
    async (from, to) => {
      const view = await renderWithProviders(button({ variant: from }));
      const before = drawn();

      await view.rerender(button({ variant: to }));
      expect(drawn()).toHaveStyle({ backgroundColor: FILL[to] });
      expect(drawn() === before).toBe(true);
      await view.rerender(button({ variant: from }));
      if (FILL[from]) expect(drawn()).toHaveStyle({ backgroundColor: FILL[from] });
      expect(drawn() === before).toBe(true);
    },
  );

  it.each(SOLID)("stays the same %s button when it can be pressed at last", async (variant) => {
    const view = await renderWithProviders(button({ variant, disabled: true }));
    const before = drawn();

    await view.rerender(button({ variant }));
    expect(drawn()).toHaveStyle({ backgroundColor: FILL[variant] });
    expect(drawn() === before).toBe(true);
  });

  // The card's colours reach a button that has none of its own: named "on night", the main button would be
  // gold on a gold card, and an outline's words ivory on ivory.
  it.each([
    ["on-night", GOLD, PEARL],
    ["on-paper", MIDNIGHT, MIDNIGHT],
    ["on-gold", MIDNIGHT, MIDNIGHT],
    ["on-peacock", GOLD, PEARL],
  ])("takes the colours of the card it stands on: %s", async (card, fill, ink) => {
    await renderWithProviders(
      <View className={`${card} bg-surface`}>
        <Button testID="main">Approve</Button>
        <Button variant="secondary">Not yet</Button>
        <Button variant="night" testID="solid">
          See the photos
        </Button>
      </View>,
    );
    expect(screen.getByTestId("main")).toHaveStyle({ backgroundColor: fill });
    expect(screen.getByText("Not yet")).toHaveStyle({ color: ink });
    expect(screen.getByTestId("solid")).toHaveStyle({ backgroundColor: NIGHT_CARD });
    expect(screen.getByText("See the photos")).toHaveStyle({ color: PEARL });
  });
});
