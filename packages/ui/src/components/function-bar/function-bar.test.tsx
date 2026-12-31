import { classes, renderWithProviders, screen } from "../../test/render";
import { Text } from "../text";
import { FunctionBar } from "./function-bar";

describe("FunctionBar", () => {
  it("is as long as its share, in the function's colour with that colour's ink", async () => {
    await renderWithProviders(
      <FunctionBar of="sangeet" share={0.94} testID="bar">
        <Text>Sangeet</Text>
      </FunctionBar>,
    );
    const bar = screen.getByTestId("bar");
    expect(bar).toHaveStyle({ minWidth: "94%" });
    expect(classes(bar.props.className)).toEqual(
      expect.arrayContaining(["bg-function-sangeet", "on-sangeet"]),
    );
  });

  it("never runs past the room there is, whatever it is given", async () => {
    await renderWithProviders(
      <FunctionBar of="other" share={1.4} testID="bar">
        <Text>Reception</Text>
      </FunctionBar>,
    );
    expect(screen.getByTestId("bar")).toHaveStyle({ minWidth: "100%" });
  });
});
