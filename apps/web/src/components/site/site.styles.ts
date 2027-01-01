import {
  cn,
  focusRingStyles,
  linkLabelStyles,
  linkStyles,
  variants,
  type LinkTone,
  type VariantProps,
} from "@ampm/ui/styles";

/**
 * The site's own recipes, built from the kit's (`@ampm/ui/styles`) so the website and the apps match.
 * Everything here is DOM classes for the Next.js site; nothing imports React Native.
 */

/** The page's gutter: 20 on a phone, 40 on a tablet, 72 at a desk. */
export const siteGutterStyles = "w-full px-5 md:px-10 xl:px-18";
/** The page's column: as wide as the window up to 1440, and centred beyond it. */
export const siteColumnStyles = "mx-auto flex w-full max-w-frame flex-col";
/**
 * The words of a half that runs to the window's edge: as wide as half the page's column, and on the side of it that
 * meets the other half, so that they stand in line with the page above and below on a wide window.
 */
export const siteHalfStyles = (side: "left" | "right"): string =>
  cn("w-full lg:max-w-half", side === "left" && "lg:ml-auto");

/**
 * A band's ground: the scope that makes everything on it readable, and its fill. Pages are stacks of
 * bands, edge to edge: `night` is the page's own obsidian, `card` a shade lighter, `ivory` for what is read, and
 * `gold` for one short part of a page.
 */
export const bandGroundStyles = variants("text-primary", {
  variants: {
    ground: {
      night: "",
      card: "on-night bg-surface-elevated",
      ivory: "on-ivory bg-surface",
      gold: "on-gold bg-surface",
    },
  },
  defaultVariants: { ground: "night" },
});

export type BandGround = NonNullable<VariantProps<typeof bandGroundStyles>["ground"]>;

export interface NavLinkStyleOptions {
  /** The page on screen: over a gold line, never colour alone. */
  readonly isCurrent?: boolean | undefined;
  readonly tone?: LinkTone | undefined;
}

/** A navigation link on one DOM element: Manrope 14, a 44px target, gold under the pointer. */
export function navLinkStyles({
  isCurrent = false,
  tone = "primary",
}: NavLinkStyleOptions = {}): string {
  return cn(
    linkStyles({ variant: "nav" }),
    linkLabelStyles({ variant: "nav", tone }),
    "whitespace-nowrap rounded-none border-b border-transparent font-sans-medium text-sm web:font-medium",
    isCurrent && "border-brand",
  );
}

/** An underlined link on its own line ("How it works"): the accent, or the plain ink with `primary`. */
export function textLinkStyles(tone: LinkTone = "accent"): string {
  return cn(
    linkStyles({ variant: "standalone" }),
    linkLabelStyles({ variant: "standalone", tone }),
    "text-lg",
  );
}

/** A quiet way on in small capitals over a gold line ("Explore destinations"). */
export const capsLinkStyles = cn(
  "inline-flex min-h-12 max-w-full shrink-0 items-center self-start border-b border-brand font-sans-bold text-xs uppercase",
  "tracking-button text-primary web:font-bold web:transition-colors web:duration-base web:hover:text-accent",
  "web:motion-reduce:transition-none",
  focusRingStyles,
);

/**
 * The focus ring of an ivory button on a dark ground. The button carries the ivory scope, whose ring is obsidian and
 * would not show on the page around it, so it takes the page's own ring.
 */
export const ivoryPillRingStyles = "web:focus-visible:shadow-halo-night";
