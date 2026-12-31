import { Pressable, View } from "react-native";

import { cn } from "../../lib/cn";
import { focusRingStyles } from "../../lib/surface-styles";
import { Icon } from "../icon";
import { Text } from "../text";

export interface OptionRowProps {
  readonly label: string;
  /** A second line under the label (a hint, a code), optional. */
  readonly description?: string | undefined;
  readonly selected: boolean;
  readonly disabled?: boolean | undefined;
  readonly onPress: () => void;
  readonly testID?: string | undefined;
}

/**
 * One choice in a sheet's radio group (Select, DateRangeField): a row one step in from the sheet, deep
 * peacock with a tick when it is the one chosen. Internal to the form components.
 */
export function OptionRow({
  label,
  description,
  selected,
  disabled = false,
  onPress,
  testID,
}: OptionRowProps) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="radio"
      // react-native-web drops accessibilityState, so the selected state is also aria-checked.
      accessibilityState={{ checked: selected, disabled }}
      aria-checked={selected}
      accessibilityLabel={label}
      testID={testID}
      className={cn(
        "min-h-12.5 flex-row items-center gap-3 rounded px-4 py-3",
        focusRingStyles,
        // The sheet is a panel already. Named here too, or NativeWind makes the row again once it is chosen.
        selected ? "on-peacock bg-surface" : "on-night bg-surface-inset",
        !selected && !disabled && "active:opacity-80 web:hover:opacity-85",
        disabled && "opacity-70",
      )}
    >
      <View className="flex-1">
        <Text variant="subheading" numberOfLines={1} accessibilityRole="none">
          {label}
        </Text>
        {description ? (
          <Text variant="bodySmall" tone="muted" numberOfLines={2}>
            {description}
          </Text>
        ) : null}
      </View>
      {selected ? <Icon name="check" /> : null}
    </Pressable>
  );
}
