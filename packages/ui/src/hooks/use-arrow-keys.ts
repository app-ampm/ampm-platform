import type { ArrowKeysMember, ArrowKeysProps } from "./use-arrow-keys.types";

export type { ArrowKeysMember, ArrowKeysProps } from "./use-arrow-keys.types";

const NONE: ArrowKeysProps = {};

/**
 * The keyboard's way through tabs or choices, spread on the View round them. Native: nothing to add, a finger and the
 * screen reader's swipes reach each. A browser gets one stop of the Tab key and the arrows (use-arrow-keys.web.ts).
 *
 *   <View role="radiogroup" aria-label="Pictures" {...useArrowKeys("radio")}>…</View>
 */
export function useArrowKeys(_member: ArrowKeysMember): ArrowKeysProps {
  return NONE;
}
