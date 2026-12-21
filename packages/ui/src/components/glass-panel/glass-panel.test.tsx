import { renderWithProviders, screen } from "../../test/render";
import { Text } from "../text";
import { GlassPanel } from "./glass-panel";
import { glassStyles } from "./glass-panel.styles";

describe("GlassPanel", () => {
  it("renders its content", async () => {
    await renderWithProviders(
      <GlassPanel testID="panel">
        <Text>Total discovery</Text>
      </GlassPanel>,
    );
    expect(screen.getByText("Total discovery")).toBeOnTheScreen();
    expect(screen.getByTestId("panel")).toBeOnTheScreen();
  });

  it("draws each recipe as a solid colour with the scope that makes its text readable", async () => {
    await renderWithProviders(<GlassPanel testID="panel" recipe="gold" />);
    expect(screen.getByTestId("panel").props.className).toContain("on-gold bg-surface");
    expect(glassStyles({ recipe: "base" })).toContain("on-night bg-surface-elevated");
    expect(glassStyles({ recipe: "peacock" })).toContain("on-peacock bg-surface");
    for (const recipe of ["base", "peacock", "gold"] as const)
      expect(glassStyles({ recipe })).not.toMatch(/blur|shadow/);
  });
});
