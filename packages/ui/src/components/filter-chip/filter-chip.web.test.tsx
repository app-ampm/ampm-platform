import { renderOnWeb } from "../../test/web";
import { FilterChip } from "./filter-chip";

describe("FilterChip in a browser", () => {
  it("fills its icon while it is on, as a saved hotel's heart is", async () => {
    const heart = (box: HTMLElement) => box.querySelector("svg")?.getAttribute("fill");
    const { container, rerender } = await renderOnWeb(<FilterChip icon="heart" label="Save" />);
    expect(heart(container)).toBe("none");
    await rerender(<FilterChip icon="heart" iconFilled label="Save" />);
    expect(heart(container)).toBe("currentColor");
  });
});
