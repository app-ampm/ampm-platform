import { variants, type VariantProps } from "../../lib/variants";

/**
 * A notice inside a page or a card (docs/design/dusk.md §4): one solid colour with the scope
 * that makes its text readable, the icon beside the text.
 *
 *   note     a panel, a shade of ivory on ivory      something worth knowing
 *   waiting  a gold line                             waiting on someone else
 *   needs    gold                                    needs you
 *   good     brown                                   verified, safe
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
        needs: "on-ivory bg-surface",
        good: "on-graphite bg-surface",
      },
    },
    defaultVariants: { look: "note" },
  },
);

export type CalloutLook = NonNullable<VariantProps<typeof calloutStyles>["look"]>;
