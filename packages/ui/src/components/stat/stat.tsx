import { View, type ViewProps } from "react-native";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { Text } from "../text";
import {
  statStyles,
  statValueSize,
  type StatAlign,
  type StatDetailTone,
  type StatSize,
  type StatTone,
} from "./stat.styles";

export interface StatProps extends Omit<ViewProps, "children"> {
  /** The line over the number: "Live weddings", "Hotel discovery". */
  readonly label: string;
  /** The number, already formatted for the reader ("18", "₹46.8L", "8 / 10"). */
  readonly value: string | number;
  /** What the number means or until when: "days left, until 5 Dec". */
  readonly caption?: string | undefined;
  /** primary (default) for counts, accent for countdowns, highlight for done or ready totals. */
  readonly tone?: StatTone | undefined;
  /** md 44 (default) for counts, lg 64 and up for countdowns. */
  readonly size?: StatSize | undefined;
  readonly align?: StatAlign | undefined;
  /** The label and caption: muted (default) or body. */
  readonly detailTone?: StatDetailTone | undefined;
  /** Defaults to "label: value caption", read as one phrase. */
  readonly accessibilityLabel?: string | undefined;
  readonly className?: string;
  readonly testID?: string | undefined;
}

/**
 * A KPI or a countdown: a label, a big Cormorant Garamond number and a caption. Screen readers meet
 * it as one phrase ("Live weddings: 18 3 with functions this week"), not as a heading. It draws no
 * surface of its own: put it in a Card, whose tone inks it.
 *
 *   <Stat label="Live weddings" value={18} caption="3 with functions this week" />
 *   <Stat label="Wedding" value={98} caption="days to go" tone="accent" size="lg" />
 *   <Card tone="figure">
 *     <Stat label="Availability requests" value={7} caption="2 past response time" />
 *   </Card>
 */
export function Stat({
  label,
  value,
  caption,
  tone = "primary",
  size = "md",
  align = "left",
  detailTone = "muted",
  accessibilityLabel,
  className,
  ...rest
}: StatProps) {
  const shown = String(value);
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? uiCopy.stat.summary(label, shown, caption)}
      className={cn(statStyles({ align }), className)}
      {...rest}
    >
      <Text variant="eyebrow" tone={detailTone} align={align}>
        {label}
      </Text>
      <Text variant="stat" tone={tone} align={align} className={statValueSize[size]}>
        {shown}
      </Text>
      {caption ? (
        <Text variant="caption" tone={detailTone} align={align}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}
