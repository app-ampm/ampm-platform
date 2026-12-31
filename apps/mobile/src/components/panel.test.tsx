import { Text } from "@ampm/ui";

import { renderWithProviders, screen, within } from "../test/render";
import { Panel } from "./panel";

describe("Panel", () => {
  it("carries its own heading, what sits beside it, and the content", async () => {
    await renderWithProviders(
      <Panel title="Who can sign in" trailing={<Text>Two</Text>} testID="panel">
        <Text>Priya Sharma</Text>
      </Panel>,
    );
    const panel = within(screen.getByTestId("panel"));
    expect(panel.getByRole("header", { name: "Who can sign in" })).toBeOnTheScreen();
    expect(panel.getByText("Two")).toBeOnTheScreen();
    expect(panel.getByText("Priya Sharma")).toBeOnTheScreen();
  });

  it("is a panel, or the tone asked for", async () => {
    await renderWithProviders(
      <>
        <Panel title="Paper" testID="paper">
          <Text>Read</Text>
        </Panel>
        <Panel title="Settled" tone="peacock" testID="settled">
          <Text>Done</Text>
        </Panel>
      </>,
    );
    expect(screen.getByTestId("paper").props.className).toContain("bg-surface-elevated");
    expect(screen.getByTestId("settled").props.className).toContain("on-peacock");
  });
});
