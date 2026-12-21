import { variants, type VariantProps } from "../../lib/variants";

/**
 * Festival Night's panel fills. The names are Peacock Night's, kept so screens move to `Card` one at a
 * time; there is no glass any more, only a solid colour with the scope that makes its text readable.
 * The whole folder goes in step 12 of the build plan (reference_docs/design/festival-night).
 *
 *   base     a night card                      peacock  deep peacock: settled, safe
 *   gold     gold: the one thing that needs you
 *
 *   <div className={cn(glassStyles({ recipe: "gold" }), calloutStyles)}>…</div>
 */
export const glassStyles = variants("", {
  variants: {
    recipe: {
      base: "on-night bg-surface-elevated text-primary",
      peacock: "on-peacock bg-surface text-primary",
      gold: "on-gold bg-surface text-primary",
    },
  },
  defaultVariants: { recipe: "base" },
});

export type GlassStyleProps = VariantProps<typeof glassStyles>;
export type GlassRecipeName = NonNullable<GlassStyleProps["recipe"]>;

/**
 * Internal-only figures (cost, margin, internal notes): dashed gold, on night or on paper. Staff screens
 * only; a client screen never renders one (security.md: internal amounts never reach a client).
 */
export const internalPanelStyles =
  "border-1.5 border-dashed border-internal-edge bg-internal text-primary";

/** A row or an inner card: one step further in than the card it sits in. */
export const flatTintStyles = "bg-surface-inset";

/**
 * Every focusable control on the web: a 3px ring, 2 away, midnight on paper and gold on night
 * (`shadow-halo` reads the scope's own colours), and no browser outline.
 */
export const focusRingStyles = "web:focus-visible:shadow-halo web:focus-visible:outline-none";

/**
 * The same focus ring on a part inside a focusable `group` (the box of a checkbox row, the track of a
 * switch, the pill inside a segment's or a chip's 44px target): the part shows the ring while its
 * pressable ancestor has keyboard focus. That ancestor takes `group web:outline-none`.
 */
export const groupFocusRingStyles = "web:group-focus-visible:shadow-halo";
