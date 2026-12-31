import { cn } from "../../lib/cn";
import { variants, type VariantProps } from "../../lib/variants";
import { flatTintStyles, internalPanelStyles } from "../../lib/surface-styles";
import type { Ground } from "../../theme/ground.types";

/** Any card is nearly square: 4. The two names stay until the last step of the rebrand. */
const NIGHT_SHAPE = "rounded-xl md:rounded-2xl";
const COLOUR_SHAPE = "rounded-xl md:rounded-3xl";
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
 *   paper     the same panel, under the name a card to read had before Dusk
 *   ivory     the one thing to act on: one on a screen, and its main button is dark
 *   gold      the same ivory card, under the name what needs you had before Dusk
 *   figure    gold, for the one main number of a screen
 *   peacock   what is settled: a graphite panel
 *   mehendi, haldi, sangeet, wedding   a wedding function: one quiet look, with its name on the card
 *   flat      a row or an inner card, one step further in than the card around it
 *   internal  figures only the team sees: dashed gold with a lock, staff screens only
 *
 * One element is the whole card, so the website uses the same recipe:
 *
 *   <article className={cardStyles({ tone: "paper", padding: "lg" })}>…</article>
 *   <a href="/destinations/udaipur" className={cardStyles({ tone: "paper", pressable: true })}>…</a>
 */
export const cardFrameStyles = variants("scope-ready flex flex-col overflow-hidden", {
  variants: {
    tone: {
      night: `${NIGHT_SHAPE} bg-surface-elevated`,
      paper: `${COLOUR_SHAPE} bg-surface-elevated`,
      ivory: `${COLOUR_SHAPE} on-paper bg-surface`,
      gold: `${COLOUR_SHAPE} on-paper bg-surface`,
      figure: `${COLOUR_SHAPE} on-gold bg-surface`,
      peacock: `${COLOUR_SHAPE} on-peacock bg-surface`,
      mehendi: `${COLOUR_SHAPE} on-mehendi bg-surface`,
      haldi: `${COLOUR_SHAPE} on-haldi bg-surface`,
      sangeet: `${COLOUR_SHAPE} on-sangeet bg-surface`,
      wedding: `${COLOUR_SHAPE} on-wedding bg-surface`,
      flat: `${NESTED_SHAPE} ${flatTintStyles}`,
      internal: `${NESTED_SHAPE} ${internalPanelStyles}`,
    },
    // A row, a phone card, a desk card. Callers add more by class where a board does (`md:p-9`).
    padding: { none: "p-0", sm: "px-3.5 py-3 md:px-4", md: "p-4.5 md:p-5.5", lg: "p-5 md:p-7" },
    pressable: { true: PRESSABLE, false: "" },
    /** What the page around the card stands on (`useGround`). */
    ground: { night: "", day: "" } satisfies Record<Ground, string>,
    /** The one of a list that is open: one step in, with a gold line. */
    selected: { true: "", false: "" },
  },
  compoundVariants: [
    { tone: ["night", "paper"], ground: "night", class: "on-night" },
    { tone: ["night", "paper"], ground: "day", class: "on-day" },
    { selected: true, class: "border border-brand bg-surface-inset" },
    // A card's ring falls on the page around it, so it is the page's, not its own scope's: a midnight ring
    // round an ivory card would vanish into the page.
    { pressable: true, ground: "night", class: "web:focus-visible:shadow-halo-night" },
    { pressable: true, ground: "day", class: "web:focus-visible:shadow-halo-day" },
    { pressable: true, tone: ["night", "paper"], class: "web:hover:bg-surface-inset" },
    { pressable: true, tone: ["ivory", "gold"], class: "web:hover:bg-surface-elevated" },
    { pressable: true, tone: "flat", class: "web:hover:bg-surface-inset/80" },
    {
      pressable: true,
      tone: ["figure", "peacock", "mehendi", "haldi", "sangeet", "wedding"],
      class: "web:hover:bg-surface/90",
    },
  ],
  defaultVariants: {
    tone: "night",
    padding: "md",
    pressable: false,
    ground: "night",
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
