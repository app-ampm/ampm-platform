import { moved, rowActions } from "./ordered-list";

describe("a list kept in an order", () => {
  it("moves a line, and leaves the list alone past either end", () => {
    expect(moved(["a", "b", "c"], 2, -1)).toEqual(["a", "c", "b"]);
    expect(moved(["a", "b", "c"], 0, 1)).toEqual(["b", "a", "c"]);
    expect(moved(["a", "b"], 1, 1)).toEqual(["a", "b"]);
    expect(moved(["a", "b"], 0, -1)).toEqual(["a", "b"]);
  });

  it("offers a line only what it can do", () => {
    const setItems = jest.fn();
    const first = rowActions({ items: ["a", "b"], index: 0, setItems, onEdit: jest.fn() });
    expect(first.onUp).toBeUndefined();
    first.onDown?.();
    expect(setItems).toHaveBeenLastCalledWith(["b", "a"]);
    first.onRemove?.();
    expect(setItems).toHaveBeenLastCalledWith(["b"]);
    const only = rowActions({ items: ["a"], index: 0, setItems, onEdit: jest.fn() });
    expect([only.onUp, only.onDown, only.onRemove]).toEqual([undefined, undefined, undefined]);
  });
});
