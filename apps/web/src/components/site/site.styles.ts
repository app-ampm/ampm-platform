import {
  cn,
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

/** The page's gutter: 20 on a phone, 40 on a tablet, 56 then 80 at a desk. */
export const siteGutterStyles = "w-full px-5 md:px-10 lg:px-14 xl:px-20";
/** The page's column: centred at 1280, the 1440 boards less their gutters. */
export const siteColumnStyles = "mx-auto flex w-full max-w-7xl flex-col";

/**
 * A band's ground: the scope that makes everything on it readable, and its fill. Pages are stacks of
 * bands, edge to edge; `night` is the page's own midnight.
 */
export const bandGroundStyles = variants("text-primary", {
  variants: {
    ground: {
      night: "",
      card: "on-night bg-surface-elevated",
      paper: "on-paper bg-surface",
      peacock: "on-peacock bg-surface",
      mehendi: "on-mehendi bg-surface",
      haldi: "on-haldi bg-surface",
      sangeet: "on-sangeet bg-surface",
      wedding: "on-wedding bg-surface",
    },
  },
  defaultVariants: { ground: "night" },
});

export type BandGround = NonNullable<VariantProps<typeof bandGroundStyles>["ground"]>;

export interface NavLinkStyleOptions {
  /** The page on screen: heavier, over a gold underline, never colour alone. */
  readonly isCurrent?: boolean | undefined;
  readonly tone?: LinkTone | undefined;
}

/** A navigation link on one DOM element: Manrope 16, a 44px target, gold under the pointer. */
export function navLinkStyles({
  isCurrent = false,
  tone = "primary",
}: NavLinkStyleOptions = {}): string {
  return cn(
    linkStyles({ variant: "nav" }),
    linkLabelStyles({ variant: "nav", tone }),
    "whitespace-nowrap font-sans-semibold web:font-semibold",
    isCurrent &&
      "font-sans-extrabold underline decoration-brand decoration-2 underline-offset-8 web:font-extrabold",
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

/**
 * The focus ring of a pearl pill on a dark ground. The pill carries the paper scope, whose ring is
 * midnight and would not show on the night around it, so it takes the ring made for night.
 */
export const paperPillRingStyles = "web:focus-visible:shadow-halo-night";
