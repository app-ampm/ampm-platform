import { variants } from "../../lib/variants";
import type { Ground } from "../../theme/ground.types";

/**
 * Toasts float at the top of the screen, 8 under the status bar (the viewport's `top` is the safe-area
 * inset), inside the phone gutter (18), stacked newest first. Never part of the layout, so the
 * viewport is absolute and lets touches through. The 8 under them is what a tall sheet keeps clear.
 */
export const toastViewportStyles =
  "absolute inset-x-0 top-0 z-toast items-center gap-2 px-4.5 py-2";

/** The card's width: the full gutter on a phone, at most 448 on a tablet or desktop. */
export const toastFrameStyles = "w-full max-w-md";

/**
 * The card: radius 22, no outline and no shadow, and the opposite of the page it lies over: paper on night,
 * midnight on the team's light pages. The icon carries the tone.
 */
export const toastStyles = variants("rounded-lg bg-surface py-3 pl-4 pr-1", {
  variants: { ground: { night: "on-paper", day: "on-night" } satisfies Record<Ground, string> },
  defaultVariants: { ground: "night" },
});

/** The card's row, the part that fades in: the tone icon, the text, and the dismiss button at the end. */
export const toastRowStyles = "flex flex-row items-start gap-3";
