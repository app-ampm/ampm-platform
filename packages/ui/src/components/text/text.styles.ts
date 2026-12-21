import { variants, type VariantProps } from "../../lib/variants";

/**
 * Festival Night type styles (docs/design/festival-night.md §2). Rozha One carries headlines, names and
 * big numbers (one weight, never bolded), Manrope everything read or pressed; `weight` switches to the
 * face that carries the weight on native (tokens: one family per face) and adds the CSS weight on the
 * web. The small variants are a step larger at a desk (`lg:`), as the boards draw them; a caller that sets
 * its own size there sets both (`className="text-xs lg:text-xs"`). The display variants have one size,
 * the phone's, and a title that grows at a desk says so where it is drawn (`className="lg:text-5xl"`, as
 * ScreenHeader does).
 */
export const textStyles = variants("", {
  variants: {
    variant: {
      // Rozha One
      hero: "font-display text-5xl", // 44 · website heroes and the sign-in line; 64 to 88 at a desk
      display: "font-display text-4xl", // 36 · a portal page's title; 52 at a desk
      title: "font-display text-4xl", // 36 · screen titles; 44 at a desk
      heading: "font-display text-2xl", // 24 · card titles, sections in a screen
      stat: "font-display text-5xl", // 44 · countdowns and big numbers (not a heading)
      // Gilda Display
      wordmark: "font-quote text-2xl tracking-wordmark", // the "AMPM" wordmark
      quote: "font-quote text-xl", // a person's own words
      // Manrope
      subheading: "font-sans-bold text-base web:font-bold", // 16 · row titles
      body: "font-sans-medium text-base web:font-medium", // 16
      bodySmall: "font-sans-medium text-sm web:font-medium lg:text-md", // 14, 15 at a desk
      caption: "font-sans-bold text-xs web:font-bold lg:text-sm", // 13, 14 at a desk
      label: "font-sans-bold text-sm web:font-bold lg:text-md", // 14, 15 at a desk · interface labels
      eyebrow: "font-sans-semibold text-sm web:font-semibold", // 14 · the line over a title, in sentence case
      data: "font-sans-bold text-sm tabular-nums web:font-bold lg:text-md", // prices, dates, counts
      // Retired monospace: renders as `data`.
      mono: "font-sans-bold text-sm tabular-nums web:font-bold lg:text-md",
      // Rozha One's Devanagari: greetings ("शुभ विवाह") only, never interface text
      greeting: "font-devanagari text-2xl",
    },
    tone: {
      primary: "text-primary",
      body: "text-body",
      muted: "text-muted",
      disabled: "text-primary/45",
      // Links and the emphasised word: gold on night, deep peacock on paper.
      accent: "text-accent",
      // Late, refused, wrong: the only red in the product (on paper), and only ever text.
      alert: "text-alert",
      highlight: "text-highlight",
      onBrand: "text-brand-ink",
      onHighlight: "text-highlight-ink",
      onHighlightDeep: "text-highlight-deep-ink",
      // On a form field, which is cream whatever it stands on.
      onField: "text-field-ink",
      onFieldMuted: "text-field-muted",
      // Status words outside a chip: the word carries the meaning.
      success: "text-primary",
      warning: "text-alert",
      danger: "text-alert",
      info: "text-primary",
      inherit: "",
    },
    weight: {
      normal: "",
      medium: "font-sans-medium web:font-medium",
      semibold: "font-sans-semibold web:font-semibold",
      bold: "font-sans-bold web:font-bold",
      extrabold: "font-sans-extrabold web:font-extrabold",
    },
    align: {
      left: "text-left",
      center: "text-center",
      right: "text-right",
    },
  },
  defaultVariants: { variant: "body", tone: "primary", weight: "normal", align: "left" },
});

export type TextStyleProps = VariantProps<typeof textStyles>;
export type TextVariant = NonNullable<TextStyleProps["variant"]>;
export type TextTone = NonNullable<TextStyleProps["tone"]>;
export type TextWeight = NonNullable<TextStyleProps["weight"]>;
export type TextAlign = NonNullable<TextStyleProps["align"]>;

/** Rozha One and Gilda Display ship one weight: `weight` never applies to these. */
export const SINGLE_WEIGHT_VARIANTS: ReadonlySet<TextVariant> = new Set([
  "hero",
  "display",
  "title",
  "heading",
  "stat",
  "wordmark",
  "quote",
  "greeting",
]);

/** The strength a variant takes when no tone is given: `body` for reading, `muted` for metadata. */
export const DEFAULT_TONE: Partial<Record<TextVariant, TextTone>> = {
  body: "body",
  bodySmall: "body",
  caption: "muted",
  eyebrow: "muted",
};
