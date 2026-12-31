import type { ComponentRef, RefObject } from "react";
import type { KeyDownEvent, View } from "react-native";

/** What stands in the group: tabs of a strip, or the choices of one question. */
export type ArrowKeysMember = "tab" | "radio";

/** What to spread on the group's View; empty on a phone. */
export interface ArrowKeysProps {
  readonly ref?: RefObject<ComponentRef<typeof View> | null>;
  readonly onKeyDown?: (event: KeyDownEvent) => void;
}
