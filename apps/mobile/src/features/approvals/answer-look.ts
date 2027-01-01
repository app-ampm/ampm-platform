import type { ButtonProps } from "@ampm/ui";

/**
 * How the answers to something stand: `row`, a yes with the others side by side under it; `stack`, one under another over
 * the width of a card, the no in words alone (AMenu); `foot`, all of them in one line at a phone's foot (AmApprovals).
 */
export type AnswerLook = "row" | "stack" | "foot";

type AnswerButton = Pick<ButtonProps, "variant" | "size" | "className" | "accessibilityLabel"> & {
  /** Shorter words, where a line holds all three. */
  readonly short?: string;
};

// As tall as the one beside it, where either takes a second line.
const BESIDE = { variant: "secondary", className: "flex-auto self-stretch" } as const;
const AT_FOOT = { variant: "secondary", size: "lg", className: "flex-auto px-3.5" } as const;

/** The button that asks for changes. */
export const CHANGES_BUTTON: Readonly<Record<AnswerLook, AnswerButton>> = {
  row: BESIDE,
  stack: { variant: "secondary", className: "min-h-13 self-stretch" },
  foot: { ...AT_FOOT, short: "Changes", accessibilityLabel: "Ask for changes" },
};

/** The button that says no. */
export const NO_BUTTON: Readonly<Record<AnswerLook, AnswerButton>> = {
  row: BESIDE,
  stack: { variant: "link", className: "self-center" },
  foot: AT_FOOT,
};
