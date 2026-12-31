import { variants, type VariantProps } from "../../lib/variants";

/**
 * The status stepper (enquiries, requests, booking milestones): done steps are peacock with a tick, the
 * current one gold, the next ones one step in from the card; connectors are peacock once the step before
 * them is done. The website can reuse the
 * recipes on DOM elements, so every flex recipe also sets `flex`.
 */
export const stepMarkerStyles = variants(
  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
  {
    variants: {
      size: { md: "", lg: "h-7.5 w-7.5" },
      state: {
        done: "bg-highlight",
        current: "bg-brand",
        upcoming: "bg-surface-inset",
      },
    },
    defaultVariants: { size: "md", state: "upcoming" },
  },
);

export type StepMarkerStyleProps = VariantProps<typeof stepMarkerStyles>;
export type StepState = NonNullable<StepMarkerStyleProps["state"]>;

/** The dot inside the current step's marker, in the ink of its gold. */
export const stepCurrentDotStyles = "h-2 w-2 rounded-full bg-brand-ink";

/**
 * A connector between two markers: a line across (horizontal) or down (vertical). `none` keeps
 * the space but draws nothing, so the first and last markers of a horizontal stepper stay centred.
 */
export const stepConnectorStyles = variants("", {
  variants: {
    orientation: { horizontal: "h-0.5 flex-1", vertical: "my-1 w-0.5 flex-1" },
    state: { done: "bg-highlight", pending: "bg-surface-inset", none: "bg-transparent" },
  },
  defaultVariants: { orientation: "horizontal", state: "pending" },
});

export type StepConnectorStyleProps = VariantProps<typeof stepConnectorStyles>;
export type StepConnectorState = NonNullable<StepConnectorStyleProps["state"]>;

/** The number in an `inline` step's marker, in the ink of its fill. */
export const stepNumberStyles = variants("", {
  variants: { state: { done: "", current: "text-brand-ink", upcoming: "text-primary" } },
});

/** The container: a row of equal columns or bars, a column of rows, or numbered steps that wrap. */
export const stepperStyles = variants("flex w-full", {
  variants: {
    orientation: {
      horizontal: "flex-row items-start",
      vertical: "flex-col",
      inline: "flex-row flex-wrap items-center gap-x-3 gap-y-2 md:gap-x-4",
      bars: "flex-row items-stretch gap-1",
      rules: "flex-row items-stretch gap-2.5 md:gap-5",
    },
  },
  defaultVariants: { orientation: "horizontal" },
});

export type StepperStyleProps = VariantProps<typeof stepperStyles>;
export type StepperOrientation = NonNullable<StepperStyleProps["orientation"]>;

/** One step of the `bars` without its name: settled in brown, where it stands now in gold, the rest a line. */
export const stepBarStyles = variants("h-2.5 w-full rounded-xs border", {
  variants: {
    state: {
      done: "border-waiting bg-waiting",
      current: "border-brand bg-brand",
      upcoming: "border-strong",
    },
  },
});

/**
 * One step of the `bars` with its name in it (AProposal): a tick once it is done, a gold line round where it stands
 * now. On an ivory card (AEnquiries), which has no gold, that one is dark (`isNowFilled`).
 */
export const stepBoxStyles = variants(
  "flex min-h-10 w-full flex-1 flex-row items-center gap-2 rounded-xs border px-3 py-1.5",
  {
    variants: {
      state: {
        done: "border-waiting bg-waiting",
        current: "border-brand",
        upcoming: "border-waiting",
      },
      isNowFilled: { true: "", false: "" },
    },
    compoundVariants: [{ state: "current", isNowFilled: true, class: "bg-brand" }],
    defaultVariants: { state: "upcoming", isNowFilled: false },
  },
);

/** The name in a box, in the ink of its fill. */
export const stepBoxNameStyles = variants("shrink text-xs", {
  variants: {
    state: { done: "text-waiting-ink", current: "text-accent", upcoming: "text-muted" },
    isNowFilled: { true: "", false: "" },
  },
  compoundVariants: [{ state: "current", isNowFilled: true, class: "text-brand-ink" }],
  defaultVariants: { state: "upcoming", isNowFilled: false },
});

/** One step of the `rules`: gold over what is done and what stands open, a quiet line over the rest. */
export const stepRuleStyles = variants("flex min-w-0 flex-1 flex-col border-t-2 pt-2.5", {
  variants: {
    state: { done: "border-brand", current: "border-brand", upcoming: "border-waiting" },
  },
  defaultVariants: { state: "upcoming" },
});

/** Label strength by state: the current step full strength, done steps body, upcoming muted. */
export const stepLabelTone = {
  done: "body",
  current: "primary",
  upcoming: "muted",
} as const satisfies Record<StepState, "body" | "primary" | "muted">;
