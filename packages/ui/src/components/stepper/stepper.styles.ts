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
      state: {
        done: "bg-highlight",
        current: "bg-brand",
        upcoming: "bg-surface-inset",
      },
    },
    defaultVariants: { state: "upcoming" },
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

/** The container: a row of equal columns, or a column of rows. */
export const stepperStyles = variants("flex w-full", {
  variants: {
    orientation: { horizontal: "flex-row items-start", vertical: "flex-col" },
  },
  defaultVariants: { orientation: "horizontal" },
});

export type StepperStyleProps = VariantProps<typeof stepperStyles>;
export type StepperOrientation = NonNullable<StepperStyleProps["orientation"]>;

/** Label strength by state: the current step full strength, done steps body, upcoming muted. */
export const stepLabelTone = {
  done: "body",
  current: "primary",
  upcoming: "muted",
} as const satisfies Record<StepState, "body" | "primary" | "muted">;
