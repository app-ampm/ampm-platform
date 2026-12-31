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

  it("is a panel, or ivory for the one thing to act on", async () => {
    await renderWithProviders(
      <>
        <Panel title="To read" testID="read">
          <Text>Read</Text>
        </Panel>
        <Panel title="To do" tone="ivory" testID="act">
          <Text>Do</Text>
        </Panel>
      </>,
    );
    expect(screen.getByTestId("read").props.className).toContain("bg-surface-elevated");
    expect(screen.getByTestId("act").props.className).toContain("on-ivory");
  });
});
