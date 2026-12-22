import type { LeadStatus } from "@ampm/core";
import { drawSurfaces, GOLD } from "@ampm/ui/testing";

import { renderWithProviders, screen } from "../../test/render";
import { LeadsStageTiles } from "./leads-stage-tiles";

const STAGES = [
  { status: "new", count: 7 },
  { status: "contacted", count: 4 },
] as const;

describe("LeadsStageTiles as a phone draws them", () => {
  afterEach(() => jest.restoreAllMocks());

  it("keeps a stage's tile when the stage opens, and when another does", async () => {
    drawSurfaces();
    const tiles = (selected: LeadStatus) => (
      <LeadsStageTiles stages={STAGES} selected={selected} onSelect={() => undefined} />
    );
    const tile = () => screen.getByTestId("leads-stage-contacted").children[0];
    const view = await renderWithProviders(tiles("new"));
    const drawn = tile();
    expect(drawn).not.toHaveStyle({ backgroundColor: GOLD });

    await view.rerender(tiles("contacted"));
    expect(tile()).toHaveStyle({ backgroundColor: GOLD });
    expect(tile() === drawn).toBe(true);
    await view.rerender(tiles("new"));
    expect(tile()).not.toHaveStyle({ backgroundColor: GOLD });
    expect(tile() === drawn).toBe(true);
  });
});
