import { renderHook } from "@testing-library/react-native";
import { Platform } from "react-native";

import { breakpointFor, useBreakpoint } from "./use-breakpoint";

const mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

async function layoutAt(width: number, height: number) {
  Object.assign(mockWindow, { width, height });
  const { result } = await renderHook(() => useBreakpoint());
  return result.current;
}

describe("breakpointFor", () => {
  it("steps at the tokens' widths", () => {
    expect(breakpointFor(390)).toBe("base");
    expect(breakpointFor(767)).toBe("base");
    expect(breakpointFor(768)).toBe("md");
    expect(breakpointFor(1024)).toBe("lg");
    expect(breakpointFor(1280)).toBe("xl");
  });
});

describe("useBreakpoint in the apps", () => {
  afterEach(() => jest.restoreAllMocks());

  it("keeps a phone's layout when the phone is turned sideways", async () => {
    for (const [width, height] of [
      [844, 390],
      [956, 440],
      [1040, 480],
    ] as const) {
      const { breakpoint, isPhone, atLeast } = await layoutAt(width, height);
      expect([breakpoint, isPhone, atLeast("md")]).toEqual(["base", true, false]);
    }
  });

  it("gives a tablet its own layout both ways round", async () => {
    expect((await layoutAt(800, 1280)).breakpoint).toBe("md");
    expect((await layoutAt(1280, 800)).breakpoint).toBe("xl");
    // The smallest there is, less the bars of the system.
    expect((await layoutAt(960, 552)).breakpoint).toBe("md");
  });

  it("goes by the width alone in an iPad's low window, and in a narrow one", async () => {
    if (Platform.OS !== "ios") throw new Error("these tests run as iOS");
    jest.spyOn(Platform, "isPad", "get").mockReturnValue(true);
    expect((await layoutAt(1100, 500)).breakpoint).toBe("lg");
    expect((await layoutAt(507, 1133)).breakpoint).toBe("base");
  });
});
