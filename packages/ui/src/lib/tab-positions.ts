import type { LayoutChangeEvent } from "react-native";

/** Where a tab sits in its row, and how wide it is. */
export interface TabSlot {
  readonly x: number;
  readonly width: number;
}

/** The tabs of one row, and where they are now when nobody has said that they moved. */
export interface TabPositions {
  /** Notes which element a tab is, from the layout event it reports. */
  readonly remember: (key: string, event: LayoutChangeEvent) => void;
  /** Where each remembered tab is now; empty where a tab reports its own moves. */
  readonly read: () => Readonly<Record<string, TabSlot>>;
}

/**
 * On a phone every tab reports its layout again when it moves, so there is nothing to look up. A browser
 * reports a tab that changes size and stays silent about one that another tab pushes along: the web
 * build's copy, in `tab-positions.web.ts`, measures them.
 *
 * @example
 * const positions = createTabPositions();
 * positions.remember("media", event);
 * const moved = positions.read();
 */
export function createTabPositions(): TabPositions {
  return { remember: () => undefined, read: () => ({}) };
}
