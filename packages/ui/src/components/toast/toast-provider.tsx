import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ToastChanges } from "./change-watch";
import { ToastViewport } from "./toast-viewport";
import { ToastWindowsContext, useWindowStack, type ToastWindows } from "./toast-windows";
import type { ToastContextValue, ToastOptions } from "./toast.types";
import { useToastItems } from "./use-toast-items";

const ToastContext = createContext<ToastContextValue | null>(null);

export interface ToastProviderProps {
  readonly children: ReactNode;
  readonly dismissLabel?: string | undefined;
  /** The changes the app sends (`createChangeWatch`): a problem goes once the change it is about was made. */
  readonly changes?: ToastChanges | undefined;
}

/**
 * What `useToast()` gives, over the toasts themselves: each remembers the pop-up it came up in. Read as it is shown,
 * from a ref, so that `show` stays the same function while pop-ups open and close.
 */
function useToasts(changes: ToastChanges | undefined) {
  const { items, add, dismiss, forgetWindow, settle } = useToastItems();
  const { top, enter } = useWindowStack(forgetWindow);
  const topWindow = useRef(top);
  useLayoutEffect(() => {
    topWindow.current = top;
  }, [top]);
  useEffect(() => changes?.onMade(settle), [changes, settle]);
  const show = useCallback(
    (options: ToastOptions) => add(options, topWindow.current, changes?.failed() ?? null),
    [add, changes],
  );
  return { items, top, enter, show, dismiss };
}

/**
 * Brief confirmations and non-blocking warnings. Mount once near the root; `useToast()` anywhere
 * below. Toasts are announced politely and stack newest first. A confirmation goes on a timer; a problem,
 * or one with an action, stays until it is closed, and a problem that comes again takes the first one's
 * place; one that asks for a correction gives way to whatever the next try comes to, and one about a change that failed
 * goes once that change is made (`changes`). While a pop-up is open its own window draws them (`ToastLayer`), since it
 * covers this one.
 */
export function ToastProvider({ children, dismissLabel, changes }: ToastProviderProps) {
  const { items, top, enter, show, dismiss } = useToasts(changes);
  const value = useMemo<ToastContextValue>(() => ({ show, dismiss }), [show, dismiss]);
  const { top: topInset } = useSafeAreaInsets();
  const [arrived] = useState(() => new Set<number>());
  const windows = useMemo<ToastWindows>(() => {
    const viewport = { items, onDismiss: dismiss, dismissLabel, topInset, arrived };
    return { top, enter, viewport };
  }, [top, enter, items, dismiss, dismissLabel, topInset, arrived]);

  return (
    <ToastContext.Provider value={value}>
      <ToastWindowsContext.Provider value={windows}>
        {children}
        {top === null ? <ToastViewport {...windows.viewport} /> : null}
      </ToastWindowsContext.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (context === null) throw new Error("useToast() needs a <ToastProvider> above it");
  return context;
}
