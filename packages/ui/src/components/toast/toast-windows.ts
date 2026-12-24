import { createContext, useCallback, useState } from "react";

import type { ToastViewportProps } from "./toast.types";

/** The windows open over the page, and what each needs to draw the toasts in the page's stead. */
export interface ToastWindows {
  /** The one opened last, which is over the others; `null` while only the page is there. */
  readonly top: string | null;
  /** Called as a window opens; what it returns, as it closes. */
  readonly enter: (id: string) => () => void;
  /** What the page draws while it is alone, and the top window instead of it. */
  readonly viewport: ToastViewportProps;
}

/** Given by `ToastProvider`, read by `ToastLayer`; apart from `useToast()`, whose callers draw nothing. */
export const ToastWindowsContext = createContext<ToastWindows | null>(null);

/** The windows open now, in the order they opened; `onClosed` hears of each as it closes. */
export function useWindowStack(
  onClosed: (id: string) => void,
): Pick<ToastWindows, "top" | "enter"> {
  const [open, setOpen] = useState<readonly string[]>([]);
  const enter = useCallback(
    (id: string) => {
      setOpen((current) => [...current, id]);
      return () => {
        setOpen((current) => current.filter((other) => other !== id));
        onClosed(id);
      };
    },
    [onClosed],
  );
  return { top: open.at(-1) ?? null, enter };
}
