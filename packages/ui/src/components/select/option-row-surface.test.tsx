import { renderWithProviders, screen } from "../../test/render";
import { DEEP_PEACOCK, drawSurfaces } from "../../test/surfaces";
import { OptionRow } from "./option-row";

describe("OptionRow as a phone draws it", () => {
  afterEach(() => jest.restoreAllMocks());

  it("stays the same row when it is chosen, and when another is", async () => {
    drawSurfaces();
    const row = (selected: boolean) => (
      <OptionRow label="Jaipur" selected={selected} onPress={() => undefined} testID="row" />
    );
    const view = await renderWithProviders(row(false));
    const drawn = screen.getByTestId("row");

    await view.rerender(row(true));
    expect(screen.getByTestId("row")).toHaveStyle({ backgroundColor: DEEP_PEACOCK });
    expect(screen.getByTestId("row") === drawn).toBe(true);
    await view.rerender(row(false));
    expect(screen.getByTestId("row") === drawn).toBe(true);
  });
});
