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
      bars: "flex-row items-start gap-1.5",
    },
  },
  defaultVariants: { orientation: "horizontal" },
});

export type StepperStyleProps = VariantProps<typeof stepperStyles>;
export type StepperOrientation = NonNullable<StepperStyleProps["orientation"]>;

/** One step of the `bars`: settled in deep peacock, where it stands now in gold, the rest in the track. */
export const stepBarStyles = variants("h-2.5 w-full rounded-full", {
  variants: {
    state: { done: "bg-highlight-deep", current: "bg-brand", upcoming: "bg-surface-inset" },
  },
});

/** Label strength by state: the current step full strength, done steps body, upcoming muted. */
export const stepLabelTone = {
  done: "body",
  current: "primary",
  upcoming: "muted",
} as const satisfies Record<StepState, "body" | "primary" | "muted">;
