import { variants, type VariantProps } from "../../lib/variants";

/**
 * A loading placeholder one step in from its card (a shade lighter on the page, a shade darker on ivory):
 * a block, a line, or a circle for avatars. Size comes from the caller's classes (`h-4 w-32`), so loading never
 * changes a size.
 */
export const skeletonStyles = variants("overflow-hidden bg-surface-inset", {
  variants: {
    shape: {
      rect: "rounded-sm",
      circle: "rounded-full",
      text: "h-4 rounded-sm",
    },
  },
  defaultVariants: { shape: "rect" },
});

export type SkeletonStyleProps = VariantProps<typeof skeletonStyles>;
export type SkeletonShape = NonNullable<SkeletonStyleProps["shape"]>;

/**
 * The shimmer over the placeholder: its opacity pulses from nothing to full and back, so the placeholder
 * breathes.
 */
export const shimmerStyles = "absolute inset-0 bg-primary/8";
