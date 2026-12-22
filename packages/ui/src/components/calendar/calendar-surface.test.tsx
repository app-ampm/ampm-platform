import { renderWithProviders, screen } from "../../test/render";
import { DEEP_PEACOCK, drawSurfaces } from "../../test/surfaces";
import { Calendar } from "./calendar";

const NOW = new Date("2026-12-21T06:30:00.000Z");

describe("Calendar as a phone draws it", () => {
  afterEach(() => jest.restoreAllMocks());

  it("keeps a day's round when the day is chosen, and when another is", async () => {
    drawSurfaces();
    const month = (value: string) => (
      <Calendar value={value} onSelect={() => undefined} now={NOW} />
    );
    const round = () => screen.getByRole("button", { name: /24 December/ }).children[0];
    const view = await renderWithProviders(month("2026-12-23"));
    const drawn = round();

    await view.rerender(month("2026-12-24"));
    expect(round()).toHaveStyle({ backgroundColor: DEEP_PEACOCK });
    expect(round() === drawn).toBe(true);
    await view.rerender(month("2026-12-23"));
    expect(round() === drawn).toBe(true);
  });
});
