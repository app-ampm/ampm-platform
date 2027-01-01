import { cn } from "../../lib/cn";
import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles } from "../../lib/surface-styles";
import {
  SINGLE_WEIGHT_VARIANTS,
  textStyles,
  type TextTone,
  type TextVariant,
} from "../text/text.styles";

/**
 * Links: Manrope in the words' own colour and underlined (ivory on night, obsidian on ivory), so gold stays with what to
 * press; navigation links are plain text. All take the accent under the pointer.
 *
 *   inline      in running text: underlined too (colour alone never marks a link)
 *   standalone  an action on its own line with a 44px target, underlined
 *   nav         site and workspace navigation, 44px target
 *
 * The box: the target, the focus ring, and `group` so the label takes the accent wherever the pointer
 * is over the target.
 */
export const linkStyles = variants(["group rounded-sm", focusRingStyles], {
  variants: {
    variant: {
      inline: "self-start",
      standalone: "flex min-h-touch max-w-full flex-row items-center gap-1.5 self-start",
      nav: "flex min-h-touch flex-row items-center gap-1.5 self-start",
    },
  },
  defaultVariants: { variant: "inline" },
});

export type LinkVariant = NonNullable<VariantProps<typeof linkStyles>["variant"]>;
export type LinkTone = Extract<TextTone, "accent" | "primary" | "body" | "muted">;

/** Any other tone takes the accent under the pointer: on the label itself or through the box's group. */
const HOVER_ACCENT = "web:hover:text-accent web:group-hover:text-accent";

const linkInk = variants(
  "web:transition-colors web:duration-base web:motion-reduce:transition-none",
  {
    variants: {
      variant: { inline: "underline", standalone: "underline", nav: "" },
      tone: { accent: "", primary: HOVER_ACCENT, body: HOVER_ACCENT, muted: HOVER_ACCENT },
    },
  },
);

/** The heading ink for inline and standalone links, plain text for navigation. */
export const linkDefaultTone = {
  inline: "primary",
  standalone: "primary",
  nav: "body",
} as const satisfies Record<LinkVariant, LinkTone>;

/** What a link is set in unless the caller picks a Text variant: 16 in a line of words, 14 on its own. */
export const linkTextVariant = {
  inline: "body",
  standalone: "label",
  nav: "body",
} as const satisfies Record<LinkVariant, TextVariant>;

const LINK_WEIGHT = { inline: "semibold", standalone: "semibold", nav: "semibold" } as const;

export interface LinkLabelStyleProps {
  readonly variant?: LinkVariant | undefined;
  readonly tone?: LinkTone | undefined;
  /** The type the link takes; body by default. The headline faces keep their single weight. */
  readonly textVariant?: TextVariant | undefined;
}

/**
 * The label's classes: family, size, weight, colour and the hover accent. The website's link is one DOM
 * element, so it takes both recipes:
 *
 *   <a className={cn(linkStyles({ variant: "nav" }), linkLabelStyles({ variant: "nav" }))}>About</a>
 */
export function linkLabelStyles({
  variant = "inline",
  tone,
  textVariant,
}: LinkLabelStyleProps = {}): string {
  const type = textVariant ?? linkTextVariant[variant];
  const ink = tone ?? linkDefaultTone[variant];
  const weight = SINGLE_WEIGHT_VARIANTS.has(type) ? "normal" : LINK_WEIGHT[variant];
  return cn(textStyles({ variant: type, tone: ink, weight }), linkInk({ variant, tone: ink }));
}
