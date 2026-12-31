import { variants, type VariantProps } from "../../lib/variants";

/**
 * A person as a circle of initials: gold or peacock with the fill's ink, in Manrope 800. 32 in a table
 * row, 44 in a list, 48 in the top bar, 56 beside a name, 64 on a profile.
 */
export const avatarStyles = variants("flex items-center justify-center rounded-full", {
  variants: {
    size: { sm: "h-8 w-8", md: "h-11 w-11", lg: "h-12 w-12", xl: "h-14 w-14", "2xl": "h-16 w-16" },
    // Ink is midnight, for a corner of a picture; a line for one of several people in a list (APortal).
    tone: {
      brand: "bg-brand",
      highlight: "bg-highlight",
      ink: "on-night bg-surface",
      line: "border border-brand",
    },
  },
  defaultVariants: { size: "md", tone: "brand" },
});

export type AvatarStyleProps = VariantProps<typeof avatarStyles>;
export type AvatarSize = NonNullable<AvatarStyleProps["size"]>;
export type AvatarTone = NonNullable<AvatarStyleProps["tone"]>;

/** Initials grow with the circle. */
export const avatarInitialsSize: Record<AvatarSize, string> = {
  sm: "text-2xs lg:text-2xs",
  md: "text-md lg:text-md",
  lg: "text-base lg:text-base",
  xl: "text-lg lg:text-lg",
  "2xl": "text-xl lg:text-xl",
};

/** Each fill's own ink. */
export const avatarInitialsTone = {
  brand: "onBrand",
  highlight: "onHighlight",
  ink: "primary",
  line: "primary",
} as const;

/**
 * Inside a group every circle wears a 2px ring in the colour it sits on, and each after the first slides
 * 8px under its neighbour's ring. The "+3" circle is one step in from the card.
 */
export const avatarGroupStyles = variants("flex flex-row items-center");
export const avatarRingStyles = "border-2 border-surface";
export const avatarOverlapStyles = "-ml-2";
export const avatarOverflowStyles = "bg-surface-inset";

/** Gold, then peacock, then gold again: neighbours never share a fill. */
export function avatarGroupTone(index: number): AvatarTone {
  return index % 2 === 0 ? "brand" : "highlight";
}

/**
 * The first letters of the first two words, uppercase: "Ananya Sharma" → "AS", "Eva" → "E". Words that
 * do not start with a letter or digit ("&", "-") are skipped: "Rhea & Partner" → "RP", not "R&".
 */
export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter((word) => /^[\p{L}\p{N}]/u.test(word))
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();
}
