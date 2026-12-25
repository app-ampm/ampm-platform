import { Text } from "react-native";

import { renderWithProviders, screen } from "../../test/render";
import { InternalFigure } from "./internal-figure";
import { InternalPanel } from "./internal-panel";
import { internalPanelBoxStyles } from "./internal-panel.styles";

describe("InternalPanel", () => {
  it("heads its content with who sees it", async () => {
    await renderWithProviders(
      <InternalPanel>
        <Text>Cost ₹5,10,000 · margin 18%</Text>
      </InternalPanel>,
    );
    const label = screen.getByText("Only the team sees this");
    expect(label).toBeOnTheScreen();
    expect(label.props.className).toContain("text-internal-ink");
    expect(screen.getByText("Cost ₹5,10,000 · margin 18%")).toBeOnTheScreen();
  });

  it("takes its label as a prop", async () => {
    await renderWithProviders(<InternalPanel label="Internal note · Meera, 5 Nov" />);
    expect(screen.getByText("Internal note · Meera, 5 Nov")).toBeOnTheScreen();
    expect(screen.queryByText("Only the team sees this")).toBeNull();
  });

  it("is a dashed panel from the internal-only recipe", async () => {
    await renderWithProviders(<InternalPanel testID="internal" className="mt-2" />);
    const panel = screen.getByTestId("internal");
    expect(panel.props.className).toContain("border-dashed");
    expect(panel.props.className).toContain("border-internal-edge");
    expect(panel.props.className).toContain("bg-internal");
    expect(panel.props.className).toContain("rounded-lg");
    expect(panel.props.className).toContain("px-4");
    expect(panel.props.className).toContain("mt-2");
    expect(internalPanelBoxStyles()).toContain("gap-2");
  });

  it("stands on the page without the box, and still says who sees it", async () => {
    await renderWithProviders(<InternalPanel testID="internal" look="page" />);
    expect(screen.getByText("Only the team sees this")).toBeOnTheScreen();
    const { className } = screen.getByTestId("internal").props;
    expect(className).toContain("gap-2");
    expect(className).not.toContain("border-dashed");
    expect(className).not.toContain("bg-internal");
    expect(className).not.toContain("px-4");
  });
});

describe("InternalFigure", () => {
  it("boxes one figure in the same dashes, and says who sees it", async () => {
    await renderWithProviders(<InternalFigure testID="cost">₹47,90,000</InternalFigure>);
    expect(screen.getByTestId("cost").props.className).toContain("border-dashed");
    expect(screen.getByLabelText("₹47,90,000, only the team sees this")).toHaveTextContent(
      "₹47,90,000",
    );
  });
});
