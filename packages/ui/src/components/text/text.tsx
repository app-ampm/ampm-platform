import { Text as NativeText, type TextProps as NativeTextProps } from "react-native";

import { cn } from "../../lib/cn";
import {
  DEFAULT_TONE,
  SINGLE_WEIGHT_VARIANTS,
  textStyles,
  type TextAlign,
  type TextTone,
  type TextVariant,
  type TextWeight,
} from "./text.styles";

export interface TextProps extends NativeTextProps {
  /**
   * Family and size: hero, display, title, heading and stat in Rozha One; body, label, eyebrow and data
   * in Manrope; wordmark and quote in Gilda Display; greeting for Devanagari greetings only.
   */
  readonly variant?: TextVariant | undefined;
  /** Defaults to `primary` for headings and values, `body` for reading, `muted` for captions and eyebrows. */
  readonly tone?: TextTone | undefined;
  /** Applies to the Manrope variants; Rozha One and Gilda Display have one weight. */
  readonly weight?: TextWeight | undefined;
  readonly align?: TextAlign | undefined;
  readonly className?: string;
}

/**
 * How deep a heading lies in its page, for a browser, whose screen readers go from heading to heading: the page's title,
 * its parts, and what is in a part. A heading in another variant is in a part. `aria-level` says otherwise at one place.
 */
const HEADING_LEVELS: ReadonlyMap<TextVariant, number> = new Map([
  ["hero", 1],
  ["display", 1],
  ["title", 1],
  ["heading", 2],
  ["subheading", 3],
]);
const LEVEL_OF_OTHERS = 3;

const CAPPED_VARIANTS: ReadonlySet<TextVariant> = new Set(["hero", "display", "title", "stat"]);

/**
 * NativeWind cannot express `font-variant-numeric` on native (it warns and drops `tabular-nums`), so
 * the data variants, and any text whose caller asks for `tabular-nums` by class (MoneyText at any
 * size, the rail's counts), also set React Native's own `fontVariant`: prices, dates and counts keep
 * aligned digits on iOS and Android as they do on the web. A constant, not a theme value.
 */
const TABULAR_VARIANTS: ReadonlySet<TextVariant> = new Set(["data", "mono"]);
const TABULAR_CLASS = /(^|\s)tabular-nums(\s|$)/;
const TABULAR_STYLE = { fontVariant: ["tabular-nums" as const] };

function isTabular(variant: TextVariant, className: string | undefined): boolean {
  return TABULAR_VARIANTS.has(variant) || TABULAR_CLASS.test(className ?? "");
}

/**
 * The one way to put words on screen. Headings announce themselves as headers to screen readers;
 * font scaling stays on (accessibility rules), capped for the display sizes so layouts survive.
 *
 *   <Text variant="title">Find your venue</Text>
 *   <Text variant="eyebrow">Hotel discovery</Text>
 *   <Text variant="data">₹16,000–24,000</Text>
 *   <Text tone="muted" weight="medium">Indicative range, verified 12 March</Text>
 */
export function Text({
  variant = "body",
  tone,
  weight,
  align,
  className,
  accessibilityRole,
  style,
  ...rest
}: TextProps) {
  const role = accessibilityRole ?? (HEADING_LEVELS.has(variant) ? "header" : undefined);
  const resolvedTone = tone ?? DEFAULT_TONE[variant] ?? "primary";
  const resolvedWeight = SINGLE_WEIGHT_VARIANTS.has(variant) ? "normal" : weight;
  return (
    <NativeText
      {...(role ? { accessibilityRole: role } : {})}
      {...(role === "header" && { "aria-level": HEADING_LEVELS.get(variant) ?? LEVEL_OF_OTHERS })}
      maxFontSizeMultiplier={CAPPED_VARIANTS.has(variant) ? 1.3 : 2}
      className={cn(
        textStyles({ variant, tone: resolvedTone, weight: resolvedWeight, align }),
        className,
      )}
      style={isTabular(variant, className) ? [TABULAR_STYLE, style] : style}
      {...rest}
    />
  );
}
