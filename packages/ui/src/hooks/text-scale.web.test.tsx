import { Text } from "react-native";

import { renderOnWeb } from "../test/web";
import type * as TextScale from "./text-scale";
import { useBreakpoint } from "./use-breakpoint";
import { useLargeText } from "./use-large-text";

let mockScale = 1;
jest.mock("./text-scale", () => ({ browserTextScale: () => mockScale }));

/** How many times its usual size the text is in a page opened with the browser's text at this size. */
function scaleAt(size: string): number {
  document.documentElement.style.fontSize = size;
  let scale = 0;
  // It is read once for a page, so each page here reads it anew.
  jest.isolateModules(() => {
    scale = jest.requireActual<typeof TextScale>("./text-scale").browserTextScale();
  });
  return scale;
}

function Layout() {
  return <Text>{`${useBreakpoint().breakpoint}, ${useLargeText() ? "large" : "usual"}`}</Text>;
}

describe("a browser's text size", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    document.documentElement.style.fontSize = "";
  });

  it("is the page's own, beside what it is when nobody changed it", () => {
    expect([scaleAt(""), scaleAt("16px"), scaleAt("20px"), scaleAt("32px")]).toEqual([
      1, 1, 1.25, 2,
    ]);
  });

  it.each([
    [1, "xl, usual"],
    [1.25, "lg, usual"],
    [2, "base, large"],
  ])("lays 1440 out at the step that has room for text %p times its size", async (scale, step) => {
    mockScale = scale;
    jest.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1440);
    window.dispatchEvent(new Event("resize"));
    const { container } = await renderOnWeb(<Layout />);
    expect(container.textContent).toBe(step);
  });
});
