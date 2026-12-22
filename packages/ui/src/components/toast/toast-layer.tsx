import { useContext, useEffect, useId, useLayoutEffect } from "react";

import { ToastViewport } from "./toast-viewport";
import { ToastWindowsContext } from "./toast-windows";
import type { ToastReach } from "./toast.types";

export interface ToastLayerProps extends ToastReach {
  /** Whether the window is open: one on its way out hands the messages back at once. */
  readonly isOpen: boolean;
}

/**
 * Where a window over the page draws the toasts while it is the topmost. A `Modal` is a window of its
 * own above the app's, so what `ToastProvider` draws lies behind it: a failed save would go unseen, or
 * stand under the shade with its cross out of reach. Last in the window, so it is over everything there
 * and the Tab key meets it after the form. Without a provider it draws nothing.
 *
 *   <Modal visible={open}>{panel}<ToastLayer isOpen={open} /></Modal>
 */
export function ToastLayer({ isOpen, onReach }: ToastLayerProps) {
  const id = useId();
  const windows = useContext(ToastWindowsContext);
  const enter = windows?.enter;
  // Before the browser paints, so no frame shows the messages behind the window, or nowhere.
  useLayoutEffect(() => (isOpen ? enter?.(id) : undefined), [isOpen, enter, id]);
  const shown = isOpen && windows?.top === id ? windows.viewport : null;
  const isEmpty = !shown || shown.items.length === 0;
  useEffect(() => {
    if (isEmpty) onReach?.(0);
  }, [isEmpty, onReach]);
  return shown ? <ToastViewport {...shown} onReach={onReach} /> : null;
}
