import { useSyncExternalStore } from "react";
import type { ScaledSize } from "react-native";

import { act } from "./render";

/*
 * A window a test can make wider and narrower while a page is open: what reads the width draws again, as it does when
 * somebody drags the window's edge. Tests only.
 *
 *   jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
 *     __esModule: true,
 *     default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
 *   }));
 */

const listeners = new Set<() => void>();
let width = 1440;

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useSizedWindow(): ScaledSize {
  const now = useSyncExternalStore(subscribe, () => width);
  return { width: now, height: 900, scale: 2, fontScale: 1 };
}

/** The width a page opens at, before it is drawn. */
export function openAt(next: number): void {
  width = next;
}

/** Another width while the page is open. */
export async function resizeTo(next: number): Promise<void> {
  await act(() => {
    width = next;
    listeners.forEach((listener) => listener());
  });
}
