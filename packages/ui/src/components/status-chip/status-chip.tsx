import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { Icon, type IconName } from "../icon";
import { Text } from "../text";
import {
  chipIconInk,
  chipStyles,
  chipTextStyles,
  type ChipSize,
  type StatusTone,
} from "./status-chip.styles";

export interface StatusChipProps extends Omit<ViewProps, "children"> {
  /** Always a word, never a colour alone. Sentence case: "Checked 2 Nov". */
  readonly label: string;
  /**
   * The treatment (docs/design/festival-night.md §6): `success` settled or done, `warning` waiting on
   * someone else, `danger` needs you, late or blocked, `neutral` old or closed, `info` a plain fact,
   * `brand` a highlight such as "5-star".
   */
  readonly tone?: StatusTone | undefined;
  readonly size?: ChipSize | undefined;
  /** Replaces the tone's own icon; `null` leaves it out where a row of chips would repeat it. */
  readonly icon?: IconName | null | undefined;
  /** Runs a label that doesn't fit on to a second line instead of cutting it, for one whose end matters. */
  readonly wraps?: boolean | undefined;
  readonly className?: string;
}

/** The icon a tone takes when the caller names none; a plain fact has one only when one fits. */
const TONE_ICON: Readonly<Record<StatusTone, IconName | null>> = {
  success: "check",
  warning: "alert-circle",
  danger: "alert-triangle",
  neutral: "history",
  info: null,
  brand: null,
};

/**
 * A status as a labelled pill with its icon. Screen readers read the label (one element, role text); the
 * colour only underlines it.
 *
 *   <StatusChip label="Holds 420" tone="success" />
 *   <StatusChip label="Asked hotel" tone="warning" />
 *   <StatusChip label="5-star" tone="brand" icon="star" />
 *   <StatusChip label="Needs your answer by 5 Jan" tone="danger" icon="clock" wraps />
 */
export function StatusChip({
  label,
  tone = "neutral",
  size = "md",
  icon,
  wraps = false,
  className,
  testID,
  accessibilityLabel,
  ...rest
}: StatusChipProps) {
  const glyph = icon === undefined ? TONE_ICON[tone] : icon;
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel ?? label}
      className={cn(chipStyles({ tone, size }), wraps && "max-w-full", className)}
      testID={testID}
      {...rest}
    >
      {glyph ? <Icon name={glyph} size="xs" tone="inherit" className={chipIconInk[tone]} /> : null}
      <Text
        variant="caption"
        tone="inherit"
        numberOfLines={wraps ? undefined : 1}
        className={cn(chipTextStyles({ tone }), "shrink")}
      >
        {label}
      </Text>
    </View>
  );
}
