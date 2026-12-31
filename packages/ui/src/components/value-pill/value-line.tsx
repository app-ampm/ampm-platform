import { Pressable } from "react-native";

import { cn } from "../../lib/cn";
import { focusRingStyles } from "../../lib/surface-styles";
import { Icon } from "../icon";
import { Text } from "../text";
import type { ValuePillProps } from "./value-pill";

export type ValueLineProps = Omit<ValuePillProps, "isOn">;

/**
 * What a whole page is about, as quiet words over its title, pressed to change it (AGuests' "Ananya & Kabir, 342
 * people in 118 households"). What it is a choice of is only heard.
 *
 *   <ValueLine label="Wedding" value="Rhea & Aarav, 12 to 14 February 2027" expanded={isOpen} onPress={open} />
 */
export function ValueLine(props: ValueLineProps) {
  const { label, value, spoken = value, expanded, onPress, className, testID } = props;
  return (
    <Pressable
      ref={props.ref}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${spoken}`}
      aria-expanded={expanded}
      onPress={onPress}
      className={cn(
        "min-h-11 max-w-full flex-row items-center gap-2 rounded-sm active:opacity-80",
        focusRingStyles,
        className,
      )}
      testID={testID}
    >
      <Text weight="medium" className="min-w-0 shrink text-sm web:hover:underline">
        {value}
      </Text>
      <Icon name="chevron-down" size="sm" tone="accent" />
    </Pressable>
  );
}
