import { variants, type VariantProps } from "../../lib/variants";

/** A row of parts, 3 apart on a phone and 4 at a desk; each is as wide as its share of the whole. */
export const shareBarStyles = "flex h-4.5 w-full flex-row gap-1 md:h-8";

const FILL = {
  highlight: "bg-highlight",
  brand: "bg-brand",
  quiet: "bg-field-edge",
  empty: "bg-surface-inset",
} as const;

/** One part of the bar. However small it is, a sliver of it shows. */
export const sharePartStyles = variants("h-full min-w-1.5 rounded-xs md:rounded-sm", {
  variants: { tone: FILL },
});

/** The colour beside a part's words; an empty one has an outline, or it would be lost on its card. */
export const shareKeyStyles = variants("h-3 w-3 shrink-0 rounded-xs md:h-3.5 md:w-3.5", {
  variants: { tone: { ...FILL, empty: "border-1.5 border-field-edge bg-surface-inset" } },
});

export type ShareBarTone = NonNullable<VariantProps<typeof sharePartStyles>["tone"]>;
