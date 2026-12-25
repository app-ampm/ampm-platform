import { useEffect, useRef, useState, type ComponentRef } from "react";
import type { View } from "react-native";

type Place = ComponentRef<typeof View>;
/** Only what this page began to drag is let go on it: never a file, or a word from another page. */
const KIND = "application/x-ampm-home";

/** In a browser a view is its element. */
const elementOf = (place: Place | null): HTMLElement | null =>
  place as unknown as HTMLElement | null;

/** The newest of a handler, so that listening does not begin again at every render. */
function useNewest(handler: (() => void) | undefined) {
  const newest = useRef(handler);
  useEffect(() => {
    newest.current = handler;
  });
  return newest;
}

/** Lets a mouse drag a row, unless there is nothing to do with it. Pressing it still works as before. */
export function useDraggable(onStart: (() => void) | undefined) {
  const ref = useRef<Place>(null);
  const started = useNewest(onStart);
  const isDragged = onStart !== undefined;
  useEffect(() => {
    const element = elementOf(ref.current);
    if (!element || !isDragged) return undefined;
    const start = ({ dataTransfer }: DragEvent): void => {
      if (!dataTransfer) return;
      dataTransfer.setData(KIND, "home");
      dataTransfer.effectAllowed = "move";
      started.current?.();
    };
    element.draggable = true;
    element.addEventListener("dragstart", start);
    return () => {
      element.draggable = false;
      element.removeEventListener("dragstart", start);
    };
  }, [isDragged, started]);
  return ref;
}

const isOurs = ({ dataTransfer }: DragEvent): boolean =>
  dataTransfer?.types.includes(KIND) ?? false;

/** Where what is dragged can be let go; without `onDrop`, nothing can. */
export function useDropPlace(onDrop: (() => void) | undefined) {
  const ref = useRef<Place>(null);
  const [isOver, setOver] = useState(false);
  const dropped = useNewest(onDrop);
  const takes = onDrop !== undefined;
  useEffect(() => {
    const element = elementOf(ref.current);
    if (!element || !takes) return undefined;
    const over = (event: DragEvent): void => {
      if (!isOurs(event)) return;
      // The browser lets go only where this is refused.
      event.preventDefault();
      setOver(true);
    };
    const leave = ({ relatedTarget }: DragEvent): void => {
      if (!(relatedTarget instanceof Node && element.contains(relatedTarget))) setOver(false);
    };
    const letGo = (event: DragEvent): void => {
      setOver(false);
      if (!isOurs(event)) return;
      event.preventDefault();
      dropped.current?.();
    };
    element.addEventListener("dragover", over);
    element.addEventListener("dragleave", leave);
    element.addEventListener("drop", letGo);
    return () => {
      element.removeEventListener("dragover", over);
      element.removeEventListener("dragleave", leave);
      element.removeEventListener("drop", letGo);
    };
  }, [takes, dropped]);
  return { ref, isOver };
}
