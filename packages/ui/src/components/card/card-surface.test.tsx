import { View } from "react-native";

import { renderWithProviders, screen } from "../../test/render";
import { drawSurfaces, GOLD, PANEL, IVORY } from "../../test/surfaces";
import { Text } from "../text";
import { Card } from "./card";
import type { CardTone } from "./card.styles";

const card = (tone: CardTone) => (
  <Card tone={tone} testID="card">
    <Text>New here?</Text>
  </Card>
);
const drawn = () => screen.getByTestId("card");

describe("Card as a phone draws it", () => {
  beforeEach(drawSurfaces);
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ["flat", "night", PANEL],
    ["flat", "ivory", IVORY],
    ["internal", "ivory", IVORY],
    ["internal", "figure", GOLD],
  ] as const)("stays the same card when it turns from %s to %s", async (from, to, fill) => {
    const view = await renderWithProviders(card(from));
    const before = drawn();

    await view.rerender(card(to));
    expect(drawn()).toHaveStyle({ backgroundColor: fill });
    expect(drawn() === before).toBe(true);
    await view.rerender(card(from));
    expect(drawn() === before).toBe(true);
  });

  it("takes the colours of the card it stands in when it is flat", async () => {
    await renderWithProviders(<View className="on-graphite bg-surface">{card("flat")}</View>);
    expect(screen.getByText("New here?")).toHaveStyle({ color: IVORY });
  });
});
