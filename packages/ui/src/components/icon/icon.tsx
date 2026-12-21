import { View } from "react-native";

import { cn } from "../../lib/cn";
import { IconGlyph } from "./icon-glyph";
import type { IconName } from "./icon.registry";
import type { IconSize, IconTone } from "./icon.types";

export type { IconSize, IconTone } from "./icon.types";

export interface IconProps {
  readonly name: IconName;
  readonly size?: IconSize | undefined;
  readonly tone?: IconTone | undefined;
  /** The outline filled in: a saved heart, a star that is on. */
  readonly filled?: boolean | undefined;
  /** Spoken by screen readers; without it the icon is decorative and hidden from them. */
  readonly label?: string | undefined;
  readonly className?: string | undefined;
  readonly testID?: string | undefined;
}

const SIZES: Record<IconSize, number> = { xs: 14, sm: 16, md: 20, lg: 24, xl: 32, "2xl": 40 };

/** The colour is a class, so it follows the card the icon sits on (`on-paper`, `on-gold`…). */
const TONE_CLASS: Record<IconTone, string> = {
  primary: "text-primary",
  body: "text-body",
  muted: "text-muted",
  accent: "text-accent",
  alert: "text-alert",
  highlight: "text-highlight",
  onBrand: "text-brand-ink",
  onHighlight: "text-highlight-ink",
  onHighlightDeep: "text-highlight-deep-ink",
  onField: "text-field-ink",
  onFieldMuted: "text-field-muted",
  success: "text-primary",
  warning: "text-alert",
  danger: "text-alert",
  info: "text-primary",
  // The caller colours it with a class of its own (`className="text-waiting-ink"`).
  inherit: "",
};

/**
 * The colour class for the glyph: on native a View passes no colour down, so the drawing takes the class
 * itself; on the web it is `currentColor` and inherits.
 */
function textColorOf(classes: string): string {
  return classes
    .split(" ")
    .filter((name) => /(^|:)text-/.test(name))
    .join(" ");
}

/**
 * The shared icon (Lucide through react-native-svg, identical on every platform). Its colour is a token
 * class rather than a value read in JavaScript, so on a paper card a pearl icon turns midnight by itself.
 *
 *   <Icon name="check-circle" tone="success" label="Verified" />
 *   <Icon name="clock" tone="inherit" className="text-waiting-ink" />
 */
export function Icon({
  name,
  size = "md",
  tone = "primary",
  filled = false,
  label,
  className,
  testID,
}: IconProps) {
  const color = cn(TONE_CLASS[tone], className);
  // Decorative: hidden on iOS and Android by the two native props, and on the web by aria-hidden,
  // the one react-native-web forwards (it would otherwise expose the bare svg).
  const accessibility = label
    ? { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: label }
    : {
        accessibilityElementsHidden: true,
        importantForAccessibility: "no-hide-descendants" as const,
        "aria-hidden": true,
      };
  return (
    <View className={cn("items-center justify-center", color)} testID={testID} {...accessibility}>
      <IconGlyph name={name} pixels={SIZES[size]} filled={filled} className={textColorOf(color)} />
    </View>
  );
}
