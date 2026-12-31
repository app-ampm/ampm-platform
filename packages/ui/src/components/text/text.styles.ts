import { variants, type VariantProps } from "../../lib/variants";

/**
 * Dusk's type styles (docs/design/dusk.md §2). Cormorant Garamond carries headlines and names in its 500 and the big
 * numbers in its 600, always with the digits that stand on the line; Manrope everything read or pressed; `weight`
 * switches to the face that carries the weight on native (tokens: one family per face) and adds the CSS weight on the
 * web. The small variants are a step larger at a desk (`lg:`); a caller that sets its own size there sets both
 * (`className="text-xs lg:text-xs"`). The display variants have one size, the phone's, and a title that grows at a
 * desk says so where it is drawn (`className="lg:text-6xl"`, as ScreenHeader does).
 */
export const textStyles = variants("", {
  variants: {
    variant: {
      // Cormorant Garamond
      hero: "font-display text-5.5xl lining-nums", // 50 · website heroes and the sign-in line; 76 to 96 at a desk
      display: "font-display text-5xl lining-nums", // 42 · a portal page's title; 60 at a desk
      title: "font-display text-5xl lining-nums", // 42 · screen titles; 60 at a desk
      heading: "font-display text-3xl lining-nums", // 30 · card titles, sections in a screen
      stat: "font-display-semibold text-5xl lining-nums", // 42 · countdowns and big numbers (not a heading)
      wordmark: "font-quote text-2xl lining-nums", // the product's name; the website spaces its capitals (`tracking-wordmark`)
      quote: "font-quote text-2xl lining-nums", // a person's own words
      // Manrope
      subheading: "font-sans-semibold text-base web:font-semibold", // 16 · row titles
      body: "font-sans text-base web:font-normal", // 16
      bodySmall: "font-sans text-sm web:font-normal lg:text-md", // 14, 15 at a desk
      caption: "font-sans-medium text-xs web:font-medium lg:text-sm", // 13, 14 at a desk
      label: "font-sans-semibold text-sm web:font-semibold", // 14 · interface labels, menus
      eyebrow: "font-sans-semibold text-sm web:font-semibold", // 14 · the line over a title, in sentence case
      data: "font-sans-semibold text-sm tabular-nums web:font-semibold lg:text-md", // prices, dates, counts
      // Retired monospace: renders as `data`.
      mono: "font-sans-semibold text-sm tabular-nums web:font-semibold lg:text-md",
      // Tiro Devanagari Hindi: greetings ("शुभ विवाह") only, never interface text
      greeting: "font-devanagari text-2xl",
    },
    tone: {
      primary: "text-primary",
      body: "text-body",
      muted: "text-muted",
      disabled: "text-primary/70",
      // Links and the emphasised word: pale gold on obsidian, dark bronze on ivory.
      accent: "text-accent",
      // Late, refused, wrong. Never red: the words say it, and the problem icon stands beside them.
      alert: "text-alert",
      highlight: "text-accent", // brown is a fill: words and icons in its place are gold
      onBrand: "text-brand-ink",
      onHighlight: "text-highlight-ink",
      onHighlightDeep: "text-highlight-deep-ink",
      // On a form field.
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

/** The display sizes have the weight they are drawn in: `weight` never applies to these. */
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
