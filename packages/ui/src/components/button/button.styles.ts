import { cn } from "../../lib/cn";
import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles } from "../../lib/surface-styles";
import type { Ground } from "../../theme/ground.types";
import type { IconSize, IconTone } from "../icon/icon.types";
import { textStyles, type TextTone } from "../text/text.styles";

/**
 * Dusk's buttons (docs/design/dusk.md §4): nearly square, 48 tall, the label in small capitals.
 *
 *   primary      gold; on an ivory card obsidian, on a gold one its ink     one per screen
 *   secondary    a line and a plain label                                   Ask for changes
 *   highlight    a quiet solid button, a tick                               Mark done
 *   here         brown with a gold line                       a round button for what is on
 *   ink          an obsidian button on an ivory card                        look inside, read it
 *   night        a panel's own button, whatever it sits on                  back, map, filters
 *   gold         gold, whatever it sits on                      the website's ivory bands
 *   paper        ivory, whatever it sits on                                 the heart on a photo
 *   ghost        words only, in sentence case                               Not now
 *   link         underlined, in the accent, no padding            Change, Resend, See all
 *   destructive  a line and a label in the alert colour                     Remove hotel
 *
 * Every variant carries the line (transparent on the fills), so all stand the same size. Disabled is one look, and
 * the label says what would open it: "Go live opens at 10 of 10". Icon-only buttons are circles.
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
    "flex flex-row items-center justify-center gap-2.5 rounded-xs border-1.5 border-transparent py-2",
    // The colour changes at once: in a fade, a button that has just come on has dark words on a dark ground.
    focusRingStyles,
  ],
  {
    variants: {
      variant: {
        primary: "bg-brand",
        secondary: "border-strong bg-transparent",
        highlight: "bg-highlight-deep",
        here: "border-brand bg-highlight",
        // Their own scope comes with their fill, below: a disabled one has neither.
        ink: "",
        night: "",
        gold: "",
        paper: "",
        ghost: "bg-transparent",
        link: "bg-transparent",
        destructive: "border-alert bg-transparent",
      },
      size: {
        sm: "min-h-touch px-4.5",
        md: "min-h-12 px-5.5",
        lg: "min-h-14 px-7",
      },
      fullWidth: { true: "self-stretch", false: "self-start" },
      iconOnly: { true: "rounded-full px-0", false: "" },
      disabled: { true: "border-transparent bg-surface-inset", false: "" },
      /** What the page around the button stands on (`useGround`). */
      ground: { night: "", day: "" } satisfies Record<Ground, string>,
    },
    compoundVariants: [
      {
        variant: "primary",
        disabled: false,
        className: "active:bg-brand/85 web:hover:bg-brand-hover",
      },
      {
        variant: ["secondary", "ghost"],
        disabled: false,
        className: "active:bg-primary/12 web:hover:bg-primary/8",
      },
      { variant: "secondary", disabled: false, className: "web:hover:border-focus" },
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
      // The same ring under the name the light pages had.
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
        variant: "gold",
        disabled: false,
        className: "on-night bg-brand active:bg-brand/85 web:hover:bg-brand-hover",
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
      { variant: "link", disabled: false, className: "active:opacity-70 web:hover:opacity-90" },
      { variant: "link", disabled: true, className: "bg-transparent" },
      // Icon-only: a circle as tall as the size.
      { iconOnly: true, size: "sm", className: "h-touch w-touch" },
      { iconOnly: true, size: "md", className: "h-12 w-12" },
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
  gold: "onBrand",
  paper: "primary",
  ghost: "primary",
  link: "primary",
  destructive: "alert",
} as const satisfies Record<ButtonVariant, TextTone & IconTone>;

/** In capitals here and nowhere else; a screen reader hears the words as written. */
const LABEL_SIZE = {
  sm: "text-2xs lg:text-2xs",
  md: "text-xs lg:text-xs",
  lg: "text-xs lg:text-xs",
} as const satisfies Record<ButtonSize, string>;

export interface ButtonLabelStyleProps {
  readonly variant?: ButtonVariant | undefined;
  readonly size?: ButtonSize | undefined;
  readonly disabled?: boolean | undefined;
}

/** Words that read as a sentence, not as a button's name. */
const IN_SENTENCE_CASE: ReadonlySet<ButtonVariant> = new Set(["ghost", "link"]);

/**
 * The label's classes: Manrope 700 in small capitals at 12 (sm) or 13 in the variant's ink, muted when
 * disabled; `ghost` and `link` in sentence case at 14. Built from the Text styles, so the website's <span> and the Button's Text match.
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
    IN_SENTENCE_CASE.has(variant)
      ? "text-sm lg:text-sm"
      : ["font-sans-bold uppercase tracking-button web:font-bold", LABEL_SIZE[size]],
    variant === "link" && !disabled && "underline",
  );
}

/** Icons beside a label are 16 on `sm`, 20 above it; an icon-only circle carries 20 or 24. */
export function buttonIconSize(size: ButtonSize, iconOnly: boolean): IconSize {
  if (iconOnly) return size === "lg" ? "lg" : "md";
  return size === "sm" ? "sm" : "md";
}
