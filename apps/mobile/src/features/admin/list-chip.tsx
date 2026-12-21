import { Pressable, View } from "react-native";

import { cn, focusRingStyles, Text } from "@ampm/ui";

export interface ListChipProps {
  readonly label: string;
  /** No longer offered: it keeps its place in the list, dashed, for the records that have it. */
  readonly isRetired?: boolean | undefined;
  /** Opens the choice to change it; absent for a reader who can't. */
  readonly onPress?: (() => void) | undefined;
  readonly accessibilityLabel: string;
  readonly testID?: string | undefined;
}

/**
 * One choice of a list people pick from (Admin-Lists): a shaded pill on the paper card, 44 tall. Pressing
 * it opens the choice.
 *
 *   <ListChip label="Instagram" accessibilityLabel="Instagram, 9 leads" onPress={open} />
 */
export function ListChip({
  label,
  isRetired = false,
  onPress,
  accessibilityLabel,
  testID,
}: ListChipProps) {
  const className = cn(
    "min-h-touch justify-center rounded-lg px-4 py-2",
    isRetired ? "border-1.5 border-dashed border-field-edge" : "bg-surface-inset",
    onPress && focusRingStyles,
  );
  const words = (
    <Text weight="bold" tone={isRetired ? "muted" : "primary"}>
      {label}
    </Text>
  );
  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={accessibilityLabel}
        className={className}
        testID={testID}
      >
        {words}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className={className}
      testID={testID}
    >
      {words}
    </Pressable>
  );
}
