import type { TabPositions, TabSlot } from "./tab-positions";

/**
 * Where a row's tabs are in the browser, measured on demand. `onLayout` on the web is a ResizeObserver:
 * it fires for a tab that changes size, never for one that only moves because a tab before it appeared,
 * went or got wider. Offsets are from the row, as react-native-web's own `onLayout` gives them.
 *
 * @example
 * const positions = createTabPositions();
 * positions.remember("media", event);
 * const moved = positions.read(); // { media: { x: 186, width: 50 } }
 */
export function createTabPositions(): TabPositions {
  const nodes = new Map<string, HTMLElement>();
  return {
    remember: (key, { nativeEvent }) => {
      const target = "target" in nativeEvent ? nativeEvent.target : undefined;
      if (target instanceof HTMLElement) nodes.set(key, target);
    },
    read: () => {
      const slots: Record<string, TabSlot> = {};
      for (const [key, node] of nodes) {
        if (node.isConnected) slots[key] = { x: node.offsetLeft, width: node.offsetWidth };
        else nodes.delete(key);
      }
      return slots;
    },
  };
}
