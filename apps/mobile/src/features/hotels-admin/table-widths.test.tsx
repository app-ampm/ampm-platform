import { renderHook } from "@testing-library/react-native";

import { useRoomForAllColumns } from "./use-room-for-all-columns";

/** The window decides what a table shows: every column at the boards' width and on a phone. */
let mockWidth = 1440;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWidth, height: 900, scale: 2, fontScale: 1 }),
}));

async function at<T>(width: number, hook: () => T): Promise<T> {
  mockWidth = width;
  const { result } = await renderHook(hook);
  return result.current;
}

describe("table columns by window width", () => {
  it.each([
    [390, true],
    [768, false],
    [1280, false],
    [1440, true],
  ])("has room for every column at %i: %s", async (width, expected) => {
    expect(await at(width, useRoomForAllColumns)).toBe(expected);
  });
});
