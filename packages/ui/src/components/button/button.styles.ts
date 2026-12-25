import { cn } from "../../lib/cn";
import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles } from "../../lib/surface-styles";
import type { Ground } from "../../theme/ground.types";
import type { IconSize, IconTone } from "../icon/icon.types";
import { textStyles, type TextTone } from "../text/text.styles";

/**
 * Festival Night's buttons (docs/design/festival-night.md §5): pills in Manrope 700, 52 tall.
 *
 *   primary      gold, midnight label; on a coloured card the card's ink    one per screen
 *   secondary    a 1.5 outline and a plain label                            Ask for changes
 *   highlight    deep peacock, pearl label, a tick                          Mark done, Approve
 *   here         peacock, midnight label                          a round button for what is on
 *   ink          a midnight pill on a paper card                         look inside, read it
 *   night        a night-card pill, whatever it sits on; white with a
 *                line on the team's light pages                             back, map, filters
 *   paper        a pearl pill, whatever it sits on                          the heart on a photo
 *   ghost        text only                                                  Not now
 *   link         underlined, in the accent, no padding            Change, Resend, See all
 *   destructive  outline and label in the alert colour                      Remove hotel
 *
 * Every variant carries the 1.5 line (transparent on the fills), so all of them stand the same size.
 * Disabled is one look for every variant, a dashed line and muted text, and the label says what would
 * open it: "Go live opens at 10 of 10". Icon-only buttons are circles.
 *
 * The website (plain DOM) uses the same recipes on a <button> or an <a>, which is why the base
 * carries `flex`:
 *
 *   <button className={buttonStyles({ variant: "secondary" })}>
 *     <span className={buttonLabelStyles({ variant: "secondary" })}>Explore palaces</span>
 *   </button>
 */
export const buttonStyles = variants(
  [
    // Some variants bring a surface and the others, and any disabled one, name none: see the tokens.
    "scope-ready",
    "flex flex-row items-center justify-center gap-2 rounded-full border-1.5 border-transparent py-2",
    "web:transition-colors web:duration-base web:motion-reduce:transition-none",
    focusRingStyles,
  ],
  {
    variants: {
      variant: {
        primary: "bg-brand",
        secondary: "border-strong bg-transparent",
        highlight: "bg-highlight-deep",
        here: "bg-highlight",
        // Their own scope comes with their fill, below: a disabled one has neither.
        ink: "",
        night: "",
        paper: "",
        ghost: "bg-transparent",
        link: "bg-transparent",
        destructive: "border-alert bg-transparent",
      },
      size: {
        sm: "min-h-touch px-4.5",
        md: "min-h-13 px-5",
        lg: "min-h-14 px-7",
      },
      fullWidth: { true: "self-stretch", false: "self-start" },
      iconOnly: { true: "px-0", false: "" },
      disabled: { true: "border-2 border-dashed border-field-edge bg-transparent", false: "" },
      /** What the page around the button stands on (`useGround`). */
      ground: { night: "", day: "" } satisfies Record<Ground, string>,
    },
    compoundVariants: [
      {
        variant: "primary",
        disabled: false,
        className: "active:bg-brand/85 web:hover:bg-brand/90",
      },
      {
        variant: ["secondary", "ghost"],
        disabled: false,
        className: "active:bg-primary/12 web:hover:bg-primary/8",
      },
      {
        variant: "highlight",
        disabled: false,
        className: "active:bg-highlight-deep/85 web:hover:bg-highlight-deep/90",
      },
      {
        variant: "here",
        disabled: false,
        className: "active:bg-highlight/85 web:hover:bg-highlight/90",
      },
      {
        variant: "ink",
        disabled: false,
        className: "on-night bg-surface active:bg-surface-elevated web:hover:bg-surface-elevated",
      },
      // Its own ring is gold, which a light page does not show.
      {
        variant: "ink",
        disabled: false,
        ground: "day",
        className: "web:focus-visible:shadow-halo-day",
      },
      {
        variant: "night",
        disabled: false,
        ground: "night",
        className:
          "on-night bg-surface-elevated active:bg-surface-inset web:hover:bg-surface-inset",
      },
      {
        variant: "night",
        disabled: false,
        ground: "day",
        className:
          "on-day border-subtle bg-field active:bg-surface-inset web:hover:bg-surface-elevated",
      },
      {
        variant: "paper",
        disabled: false,
        className: "on-paper bg-surface active:bg-surface-elevated web:hover:bg-surface-elevated",
      },
      {
        variant: "destructive",
        disabled: false,
        className: "active:bg-alert/14 web:hover:bg-alert/8",
      },
      // In a line of words: the target is 44 tall, the words stand flush with what is around them.
      { variant: "link", className: "px-0" },
      { variant: "link", disabled: false, className: "active:opacity-70 web:hover:opacity-80" },
      { variant: "link", disabled: true, className: "border-1.5 border-transparent" },
      // Icon-only: a circle as tall as the size.
      { iconOnly: true, size: "sm", className: "h-touch w-touch" },
      { iconOnly: true, size: "md", className: "h-13 w-13" },
      { iconOnly: true, size: "lg", className: "h-14 w-14" },
    ],
    defaultVariants: {
      variant: "primary",
      size: "md",
      fullWidth: false,
      iconOnly: false,
      disabled: false,
      ground: "night",
    },
  },
);

export type ButtonStyleProps = VariantProps<typeof buttonStyles>;
export type ButtonVariant = NonNullable<ButtonStyleProps["variant"]>;
export type ButtonSize = NonNullable<ButtonStyleProps["size"]>;

/** The label's ink as a Text and Icon tone; icons and the busy indicator match the label. */
export const buttonLabelTone = {
  primary: "onBrand",
  secondary: "primary",
  highlight: "onHighlightDeep",
  here: "onHighlight",
  ink: "primary",
  night: "primary",
  paper: "primary",
  ghost: "primary",
  link: "accent",
  destructive: "alert",
} as const satisfies Record<ButtonVariant, TextTone & IconTone>;

const LABEL_SIZE = {
  sm: "text-md lg:text-md",
  md: "text-base lg:text-base",
  lg: "text-lg lg:text-lg",
} as const satisfies Record<ButtonSize, string>;

export interface ButtonLabelStyleProps {
  readonly variant?: ButtonVariant | undefined;
  readonly size?: ButtonSize | undefined;
  readonly disabled?: boolean | undefined;
}

/**
 * The label's classes: Manrope 700 at 15 (sm), 16 (md) or 17 (lg) in the variant's ink, muted when
 * disabled. Built from the Text styles, so the website's <span> and the Button's Text match.
 *
 *   <span className={buttonLabelStyles({ variant: "highlight", size: "lg" })}>Approve version 3</span>
 */
export function buttonLabelStyles({
  variant = "primary",
  size = "md",
  disabled = false,
}: ButtonLabelStyleProps = {}): string {
  const tone = disabled ? "muted" : buttonLabelTone[variant];
  return cn(
    textStyles({ variant: "label", tone, align: "center" }),
    LABEL_SIZE[size],
    variant === "link" && !disabled && "underline",
  );
}

/** Icons beside a label are 16 on `sm`, 20 above it; an icon-only circle carries 20 or 24. */
export function buttonIconSize(size: ButtonSize, iconOnly: boolean): IconSize {
  if (iconOnly) return size === "lg" ? "lg" : "md";
  return size === "sm" ? "sm" : "md";
}
