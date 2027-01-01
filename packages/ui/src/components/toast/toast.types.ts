import type { StatusTone } from "../status-chip/status-chip.styles";

export type ToastTone = Exclude<StatusTone, "brand">;

export interface ToastOptions {
  readonly title: string;
  readonly description?: string | undefined;
  readonly tone?: ToastTone | undefined;
  /**
   * How long it stays, in milliseconds; 0 keeps it until dismissed. Defaults to 4 seconds, or until
   * dismissed for a problem (`warning`, `danger`) and for one with an action, so it can be read and its
   * action reached by keyboard and screen reader.
   */
  readonly durationMs?: number | undefined;
  readonly action?: { readonly label: string; readonly onPress: () => void } | undefined;
  /**
   * It asks for something in a form to be put right, as "Check the highlighted fields" does: the next toast takes
   * its place, whatever the next try came to, and it goes with the pop-up it was about.
   */
  readonly isCorrection?: boolean | undefined;
}

export interface ToastItem extends ToastOptions {
  readonly id: number;
  /** The pop-up that was over the page as it was shown; null for the page itself. */
  readonly window: string | null;
  /** The change a problem is about (`ToastChanges`): made after all, the problem is over. Null for none. */
  readonly change: string | null;
}

export interface ToastViewportProps {
  readonly items: readonly ToastItem[];
  readonly onDismiss: (id: number) => void;
  readonly dismissLabel?: string | undefined;
  /**
   * What the page keeps clear at its top, a phone's clock or the strip that says there is no signal.
   * The page's own in a pop-up too, whose inset may hold a menu's height: a toast stays where it is as
   * one opens or closes.
   */
  readonly topInset: number;
  /** The toasts drawn somewhere already, which neither drop in nor speak again; the viewport adds its own. */
  readonly arrived: Set<number>;
}

export interface ToastReach {
  /** Told how far down the window the toasts reach, with the 8 kept clear under them; 0 for none. */
  readonly onReach?: ((bottom: number) => void) | undefined;
}

export interface ToastContextValue {
  /** Shows a toast and returns its id. */
  readonly show: (options: ToastOptions) => number;
  readonly dismiss: (id: number) => void;
}
