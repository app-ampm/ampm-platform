import type { ComponentRef, Ref } from "react";
import type { View } from "react-native";

type Place = Ref<ComponentRef<typeof View>>;

export interface DropPlace {
  readonly ref: Place | undefined;
  /** Whether something that can be let go here is held over it. */
  readonly isOver: boolean;
}

/**
 * Dragging with a mouse, in a browser alone (`use-drag.web.ts`): on a phone a home is tapped and its room picked, which
 * works everywhere, so this does nothing there. `onStart` says what is being dragged, for whoever takes it.
 *
 *   const ref = useDraggable(() => setDragged(home));
 */
export const useDraggable = (_onStart: (() => void) | undefined): Place | undefined => undefined;

/** Where what is dragged can be let go. */
export const useDropPlace = (_onDrop: (() => void) | undefined): DropPlace => ({
  ref: undefined,
  isOver: false,
});
