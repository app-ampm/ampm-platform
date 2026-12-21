import { renderHook } from "@testing-library/react-native";

import { useRequestColumns } from "../hotel-info-requests/info-requests-table.columns";
import { useRoomForAllColumns } from "./use-room-for-all-columns";
import { useQueueColumns } from "./verification-queue.columns";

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

const keys = (columns: readonly { readonly key: string }[]) => columns.map((column) => column.key);

describe("table columns by window width", () => {
  it.each([
    [390, true],
    [768, false],
    [1280, false],
    [1440, true],
  ])("has room for every column at %i: %s", async (width, expected) => {
    expect(await at(width, useRoomForAllColumns)).toBe(expected);
  });

  it("folds the form's number away on a tablet, and shows it at the boards' width", async () => {
    expect(keys(await at(768, useRequestColumns))).toEqual(["hotel", "sections", "status"]);
    expect(keys(await at(1440, useRequestColumns))).toContain("reference");
  });

  it("folds who checked into Good until on a tablet", async () => {
    const wide = keys(await at(1440, useQueueColumns));
    expect(keys(await at(768, useQueueColumns)).length).toBeLessThan(wide.length);
  });
});
