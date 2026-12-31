import { cn } from "../../lib/cn";
import { variants, type VariantProps } from "../../lib/variants";
import { flatTintStyles, internalPanelStyles } from "../../lib/surface-styles";

/** Any card is nearly square: 4. */
const SHAPE = "rounded-lg";
/** An inner card or a row: 3. */
const NESTED_SHAPE = "rounded";

const PRESSABLE = [
  "web:cursor-pointer web:transition-colors web:duration-base web:motion-reduce:transition-none",
  "web:focus-visible:outline-none",
].join(" ");

/**
 * A card: one solid colour with the scope that makes everything inside it readable, no outline, no
 * shadow (docs/design/dusk.md §3). The words, chips and fields inside keep their usual
 * classes on every tone; never write a second set for ivory.
 *
 *   night     a panel, for nearly everything (the default)
 *   ivory     the one thing to act on: one on a screen, and its main button is dark
 *   figure    gold, for the one main number of a screen
 *   flat      a row or an inner card, one step further in than the card around it
 *   internal  figures only the team sees: dashed gold with a lock, staff screens only
 *
 * One element is the whole card, so the website uses the same recipe:
 *
 *   <article className={cardStyles({ tone: "ivory", padding: "lg" })}>…</article>
 *   <a href="/destinations/udaipur" className={cardStyles({ pressable: true })}>…</a>
 */
export const cardFrameStyles = variants("scope-ready flex flex-col overflow-hidden", {
  variants: {
    tone: {
      night: `${SHAPE} on-night bg-surface-elevated`,
      ivory: `${SHAPE} on-ivory bg-surface`,
      figure: `${SHAPE} on-gold bg-surface`,
      flat: `${NESTED_SHAPE} ${flatTintStyles}`,
      internal: `${NESTED_SHAPE} ${internalPanelStyles}`,
    },
    // A row, a phone card, a desk card. Callers add more by class where a board does (`md:p-9`).
    padding: { none: "p-0", sm: "px-3.5 py-3 md:px-4", md: "p-4.5 md:p-5.5", lg: "p-5 md:p-7" },
    pressable: { true: PRESSABLE, false: "" },
    /** The one of a list that is open: one step in, with a gold line. */
    selected: { true: "", false: "" },
  },
  compoundVariants: [
    { selected: true, class: "border border-brand bg-surface-inset" },
    // A card's ring falls on the page around it, so it is the page's, not its own scope's: a dark ring round an ivory
    // card would vanish into the page.
    { pressable: true, class: "web:focus-visible:shadow-halo-night" },
    { pressable: true, tone: "night", class: "web:hover:bg-surface-inset" },
    { pressable: true, tone: "ivory", class: "web:hover:bg-surface-elevated" },
    { pressable: true, tone: "flat", class: "web:hover:bg-surface-inset/80" },
    { pressable: true, tone: "figure", class: "web:hover:bg-surface/90" },
  ],
  defaultVariants: {
    tone: "night",
    padding: "md",
    pressable: false,
    selected: false,
  },
});

export type CardFrameStyleProps = VariantProps<typeof cardFrameStyles>;
export type CardTone = NonNullable<CardFrameStyleProps["tone"]>;
export type CardPadding = NonNullable<CardFrameStyleProps["padding"]>;

export interface CardStyleOptions {
  readonly tone?: CardTone | undefined;
  readonly padding?: CardPadding | undefined;
  readonly pressable?: boolean | undefined;
}

/** The whole card for DOM surfaces such as the public website, with a pressed state for clickable ones. */
export function cardStyles({
  tone = "night",
  padding = "md",
  pressable = false,
}: CardStyleOptions = {}): string {
  return cn(cardFrameStyles({ tone, padding, pressable }), pressable && "active:opacity-90");
}
