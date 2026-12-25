import { act, renderHook } from "../../test/render";
import { useDraggable, useDropPlace } from "./use-drag.web";

const KIND = "application/x-ampm-home";

class FakeNode {}

/** As much of an element of the page as dragging needs. */
class Element extends EventTarget {
  draggable = false;
  readonly inside = new FakeNode();
  contains(other: unknown): boolean {
    return other === this.inside;
  }
}

/** What the browser hands from the start of a drag to where it is let go. */
function carrier(types: readonly string[] = []) {
  const kinds = [...types];
  return { types: kinds, effectAllowed: "all", setData: (kind: string) => void kinds.push(kind) };
}
const drag = (type: string, dataTransfer: object | null, relatedTarget: unknown = null) =>
  Object.assign(new Event(type, { cancelable: true }), { dataTransfer, relatedTarget });

/** A ref set from outside, as a view of the page would. */
const point = (place: { current: unknown }, element: Element): void => {
  place.current = element;
};

const realNode = globalThis.Node;
beforeAll(() => {
  Object.assign(globalThis, { Node: FakeNode });
});
afterAll(() => {
  Object.assign(globalThis, { Node: realNode });
});

type Handler = (() => void) | undefined;

describe("dragging a home on to a room in a browser", () => {
  it("lets a row be dragged only while something can be done with it", async () => {
    const started = jest.fn();
    const row = new Element();
    const view = await renderHook((onStart: Handler) => useDraggable(onStart), {
      initialProps: undefined as Handler,
    });
    point(view.result.current, row);
    expect(row.draggable).toBe(false);
    await view.rerender(started);
    expect(row.draggable).toBe(true);
    const carried = carrier();
    row.dispatchEvent(drag("dragstart", carried));
    expect(carried.types).toEqual([KIND]);
    expect(started).toHaveBeenCalledTimes(1);
    await view.rerender(undefined);
    expect(row.draggable).toBe(false);
    row.dispatchEvent(drag("dragstart", carrier()));
    expect(started).toHaveBeenCalledTimes(1);
  });

  it("marks the room under it, and tells the newest handler when it is let go", async () => {
    const old = jest.fn();
    const dropped = jest.fn();
    const room = new Element();
    const view = await renderHook((onDrop: Handler) => useDropPlace(onDrop), {
      initialProps: undefined as Handler,
    });
    point(view.result.current.ref, room);
    await view.rerender(old);
    const over = drag("dragover", carrier([KIND]));
    await act(() => void room.dispatchEvent(over));
    expect(over.defaultPrevented).toBe(true);
    expect(view.result.current.isOver).toBe(true);
    await act(() => void room.dispatchEvent(drag("dragleave", null, room.inside)));
    expect(view.result.current.isOver).toBe(true);
    await act(() => void room.dispatchEvent(drag("dragleave", null)));
    expect(view.result.current.isOver).toBe(false);
    await view.rerender(dropped);
    await act(() => void room.dispatchEvent(drag("drop", carrier([KIND]))));
    expect(dropped).toHaveBeenCalledTimes(1);
    expect(old).not.toHaveBeenCalled();
  });

  it("leaves a file, or words from another page, to the browser", async () => {
    const dropped = jest.fn();
    const room = new Element();
    const view = await renderHook((onDrop: Handler) => useDropPlace(onDrop), {
      initialProps: undefined as Handler,
    });
    point(view.result.current.ref, room);
    await view.rerender(dropped);
    for (const type of ["dragover", "drop"]) {
      const event = drag(type, carrier(["Files"]));
      await act(() => void room.dispatchEvent(event));
      expect(event.defaultPrevented).toBe(false);
    }
    expect(view.result.current.isOver).toBe(false);
    expect(dropped).not.toHaveBeenCalled();
  });
});
