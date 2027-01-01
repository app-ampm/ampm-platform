import type { CursorListResult } from "@ampm/api-client";

import { oneAfterTheOther } from "./owed-lists";

const list = (
  items: readonly string[],
  more: Partial<CursorListResult<string>> = {},
): CursorListResult<string> => ({
  items,
  isPending: false,
  isError: false,
  error: null,
  hasFailed: false,
  refetch: jest.fn(),
  hasMore: false,
  loadMore: jest.fn(),
  isLoadingMore: false,
  loadMoreError: false,
  ...more,
});

describe("two lists as one (ADue, We owe)", () => {
  it("puts what is late before what is due soon", () => {
    const soon = list(["soon"], { hasMore: true });
    const both = oneAfterTheOther(list(["late"]), soon);
    expect(both.items).toEqual(["late", "soon"]);
    both.loadMore();
    expect(soon.loadMore).toHaveBeenCalledTimes(1);
  });

  it("holds the second back until the first is read to its end", () => {
    const late = list(["late"], { hasMore: true });
    const soon = list(["soon"], { hasMore: true });
    const both = oneAfterTheOther(late, soon);
    expect(both.items).toEqual(["late"]);
    both.loadMore();
    expect(late.loadMore).toHaveBeenCalledTimes(1);
    expect(soon.loadMore).not.toHaveBeenCalled();
  });

  it("can't be read while either can't, and asks for both again", () => {
    const late = list([]);
    const soon = list([], { isError: true, error: new Error("no") });
    const both = oneAfterTheOther(late, soon);
    expect(both.isError).toBe(true);
    both.refetch();
    expect(late.refetch).toHaveBeenCalledTimes(1);
    expect(soon.refetch).toHaveBeenCalledTimes(1);
  });
});
