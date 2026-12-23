import { variants, type VariantProps } from "../../lib/variants";

/**
 * A progress bar: a pill track one step in from its card, filled with peacock (deep peacock on paper;
 * gold for a countdown or something that needs the person; quiet for a measure that falls short). 8 tall, 6 for a wizard's steps.
 * The website reuses these recipes on plain DOM elements, so every flex recipe also sets `flex`.
 *
 *   <div className={progressTrackStyles({ size: "lg" })}>
 *     <div className={progressFillStyles({ tone: "highlight" })} style={{ width: "80%" }} />
 *   </div>
 */
export const progressTrackStyles = variants(
  "w-full overflow-hidden rounded-full bg-surface-inset",
  {
    variants: {
      size: { sm: "h-1.5", md: "h-2", lg: "h-2.5", xl: "h-4.5" },
    },
    defaultVariants: { size: "md" },
  },
);

export type ProgressTrackStyleProps = VariantProps<typeof progressTrackStyles>;
export type ProgressBarSize = NonNullable<ProgressTrackStyleProps["size"]>;

/** The filled part of a continuous bar; its width is the value as a percentage (an inline style). */
export const progressFillStyles = variants("h-full rounded-full", {
  variants: {
    tone: { highlight: "bg-highlight", brand: "bg-brand", quiet: "bg-field-edge" },
  },
  defaultVariants: { tone: "highlight" },
});

export type ProgressFillStyleProps = VariantProps<typeof progressFillStyles>;
export type ProgressBarTone = NonNullable<ProgressFillStyleProps["tone"]>;

/** The line across a continuous bar at a second value: what was planned, beside what is agreed. */
export const progressMarkStyles = "absolute inset-y-0 w-1 bg-primary";

/** Segmented mode (a wizard's steps, a readiness count): a row of equal pills, 4 apart. */
export const progressSegmentsStyles = "flex w-full flex-row gap-1";

/** One segment of a segmented bar: filled in the tone, otherwise the track. */
export const progressSegmentStyles = variants("flex-1 rounded-full", {
  variants: {
    size: { sm: "h-1.5", md: "h-2", lg: "h-2.5", xl: "h-4.5" },
    tone: { highlight: "", brand: "", quiet: "" },
    filled: { true: "", false: "bg-surface-inset" },
  },
  compoundVariants: [
    { filled: true, tone: "highlight", class: "bg-highlight" },
    { filled: true, tone: "brand", class: "bg-brand" },
    { filled: true, tone: "quiet", class: "bg-field-edge" },
  ],
  defaultVariants: { size: "md", tone: "highlight", filled: false },
});
