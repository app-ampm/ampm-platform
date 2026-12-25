import { cn } from "../../lib/cn";
import { variants, type VariantProps } from "../../lib/variants";
import { flatTintStyles, focusRingStyles, pressableRowStyles } from "../../lib/surface-styles";
import type { Ground } from "../../theme/ground.types";

const PRESSABLE = cn(
  "min-h-touch web:cursor-pointer web:transition-colors web:duration-base web:motion-reduce:transition-none",
  focusRingStyles,
);

/**
 * A row in a list: "My selection", enquiries, leads. `flat` is one step in from the card it sits in, at
 * radius 16. `plain` has no fill and a rule above each row, so the last row ends the card clean. `night`
 * and `paper` are cards of their own on the page, at radius 22: paper for the ones still to read or
 * answer. Pressable rows keep the 44px target, dim on hover and press, and show the focus ring.
 *
 * The website (plain DOM) uses the same recipe on an <a> or a <div>, hence `flex` in the base:
 *
 *   <a className={listItemStyles({ tone: "flat", pressable: true })}>…</a>
 */
export const listItemStyles = variants("flex flex-row items-center gap-3", {
  variants: {
    tone: {
      flat: cn("rounded px-3.5 py-3", flatTintStyles),
      plain: "border-t border-subtle py-3",
      night: "rounded-lg bg-surface-elevated py-3 pl-3 pr-3.5",
      paper: "on-paper rounded-lg bg-surface py-3 pl-3 pr-3.5",
    },
    pressable: { true: PRESSABLE, false: "" },
    /** What the page around the row stands on (`useGround`). */
    ground: { night: "", day: "" } satisfies Record<Ground, string>,
  },
  compoundVariants: [
    { tone: "night", ground: "night", class: "on-night" },
    { tone: "night", ground: "day", class: "on-day" },
    { tone: "flat", pressable: true, class: "active:opacity-80 web:hover:bg-surface-inset/80" },
    { tone: "plain", pressable: true, class: pressableRowStyles },
    {
      tone: "night",
      pressable: true,
      class: "active:opacity-80 web:hover:bg-surface-inset",
    },
    {
      tone: "paper",
      pressable: true,
      class: "active:opacity-80 web:hover:bg-surface-elevated",
    },
    // A card of its own: its ring falls on the page around it.
    {
      tone: ["night", "paper"],
      pressable: true,
      ground: "night",
      class: "web:focus-visible:shadow-halo-night",
    },
    {
      tone: ["night", "paper"],
      pressable: true,
      ground: "day",
      class: "web:focus-visible:shadow-halo-day",
    },
  ],
  defaultVariants: { tone: "flat", pressable: false, ground: "night" },
});

export type ListItemStyleProps = VariantProps<typeof listItemStyles>;
export type ListItemTone = NonNullable<ListItemStyleProps["tone"]>;
