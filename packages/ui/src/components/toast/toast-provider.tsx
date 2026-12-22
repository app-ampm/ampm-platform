import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ToastViewport } from "./toast-viewport";
import { ToastWindowsContext, useWindowStack, type ToastWindows } from "./toast-windows";
import type { ToastContextValue, ToastItem, ToastOptions } from "./toast.types";

const ToastContext = createContext<ToastContextValue | null>(null);

export const DEFAULT_TOAST_DURATION_MS = 4000;

const isProblem = ({ tone }: ToastOptions): boolean => tone === "danger" || tone === "warning";

/**
 * How long a toast stays when the caller does not say: 0 is until it is closed. One with an action stays
 * (WCAG 2.2.1: someone moving to "View" with a keyboard or a screen reader must not lose it on a timer),
 * and so does a problem: whoever looked away must still learn that nothing was saved.
 */
const defaultDuration = (toast: ToastOptions): number =>
  toast.action || isProblem(toast) ? 0 : DEFAULT_TOAST_DURATION_MS;

/** The same problem again, after another try: it takes the first one's place, or each try would add one. */
const isRepeat = (toast: ToastOptions, earlier: ToastOptions): boolean =>
  isProblem(toast) &&
  toast.tone === earlier.tone &&
  toast.title === earlier.title &&
  toast.description === earlier.description;

const withoutRepeats = (items: readonly ToastItem[], added: ToastOptions): ToastItem[] =>
  items.filter((earlier) => !isRepeat(added, earlier));

export interface ToastProviderProps {
  readonly children: ReactNode;
  readonly dismissLabel?: string | undefined;
}

/** The toasts on screen, newest first, each with its timer where it leaves by itself. */
function useToastItems(): ToastContextValue & { readonly items: readonly ToastItem[] } {
  const [items, setItems] = useState<readonly ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  // The auto-dismiss timers end with the provider: one left running would fire into a provider that
  // is gone, and hold a test runner open after its last test.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((timer) => clearTimeout(timer));
      pending.clear();
    };
  }, []);

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current++;
      const duration = options.durationMs ?? defaultDuration(options);
      setItems((current) => [{ ...options, id }, ...withoutRepeats(current, options)]);
      if (duration > 0)
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), duration),
        );
      return id;
    },
    [dismiss],
  );
  return { items, show, dismiss };
}

/**
 * Brief confirmations and non-blocking warnings. Mount once near the root; `useToast()` anywhere
 * below. Toasts are announced politely and stack newest first. A confirmation goes on a timer; a problem,
 * or one with an action, stays until it is closed, and a problem that comes again takes the first one's
 * place. While a pop-up is open its own window draws them (`ToastLayer`), since it covers this one.
 */
export function ToastProvider({ children, dismissLabel }: ToastProviderProps) {
  const { items, show, dismiss } = useToastItems();
  const value = useMemo<ToastContextValue>(() => ({ show, dismiss }), [show, dismiss]);
  const { top, enter } = useWindowStack();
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
