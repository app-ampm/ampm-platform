import { variants, type VariantProps } from "../../lib/variants";

/**
 * A notice inside a page or a card (docs/design/festival-night.md §5): one solid colour with the scope
 * that makes its text readable, radius 22, the icon beside the text.
 *
 *   note     a night card, pearl shade on paper      something worth knowing
 *   waiting  pale gold                               waiting on someone else
 *   needs    gold                                    needs you
 *   good     deep peacock                            verified, safe
 *
 *   <div className={calloutStyles({ look: "needs" })}>…</div>
 */
export const calloutStyles = variants(
  "flex flex-row items-start gap-3 self-stretch rounded-lg px-4 py-3.5",
  {
    variants: {
      look: {
        note: "bg-track",
        waiting: "border border-brand",
        needs: "on-paper bg-surface",
        good: "on-peacock bg-surface",
      },
    },
    defaultVariants: { look: "note" },
  },
);

export type CalloutLook = NonNullable<VariantProps<typeof calloutStyles>["look"]>;
