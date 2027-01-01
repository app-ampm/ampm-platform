import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";

import type { ToastItem, ToastOptions } from "./toast.types";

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

/** A pop-up does one thing: once that went through, what stood in its way before is over. */
const isSettledBy = (added: ToastItem, earlier: ToastItem): boolean =>
  added.tone === "success" && added.window !== null && added.window === earlier.window;

/** Whether `earlier` has nothing left to say once `added` is shown. */
const isOver = (added: ToastItem, earlier: ToastItem): boolean =>
  earlier.isCorrection === true ||
  isRepeat(added, earlier) ||
  (isProblem(earlier) && isSettledBy(added, earlier));

export interface ToastItems {
  readonly items: readonly ToastItem[];
  /** Adds one, shown over the pop-up `window` or, for null, on the page, and the change that just failed; its id. */
  readonly add: (options: ToastOptions, window: string | null, failed: string | null) => number;
  readonly dismiss: (id: number) => void;
  /** A pop-up has closed: what it asked to be put right can't be any more. */
  readonly forgetWindow: (window: string) => void;
  /** A change was made: what said that it had failed is over. */
  readonly settle: (change: string) => void;
}

type SetItems = Dispatch<SetStateAction<readonly ToastItem[]>>;

/** What ends a toast before its time: its pop-up closed, or the change it speaks of was made after all. */
function useOverItems(setItems: SetItems): Pick<ToastItems, "forgetWindow" | "settle"> {
  const forgetWindow = useCallback(
    (window: string) =>
      setItems((current) => current.filter((item) => !item.isCorrection || item.window !== window)),
    [setItems],
  );
  const settle = useCallback(
    (change: string) => setItems((current) => current.filter((item) => item.change !== change)),
    [setItems],
  );
  return { forgetWindow, settle };
}

/** The toasts on screen, newest first, each with its timer where it leaves by itself. */
export function useToastItems(): ToastItems {
  const [items, setItems] = useState<readonly ToastItem[]>([]);
  const over = useOverItems(setItems);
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

  const add = useCallback(
    (options: ToastOptions, window: string | null, failed: string | null) => {
      const change = isProblem(options) ? failed : null;
      const added: ToastItem = { ...options, id: nextId.current++, window, change };
      const duration = options.durationMs ?? defaultDuration(options);
      setItems((current) => [added, ...current.filter((earlier) => !isOver(added, earlier))]);
      if (duration > 0)
        timers.current.set(
          added.id,
          setTimeout(() => dismiss(added.id), duration),
        );
      return added.id;
    },
    [dismiss],
  );

  return { items, add, dismiss, ...over };
}
