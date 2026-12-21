import { Pressable } from "react-native";

import { Icon, Text, cn, focusRingStyles } from "@ampm/ui";

export interface BackLinkProps {
  /** Where it goes: "All places", "Udaipur hotels". */
  readonly label: string;
  readonly onPress: () => void;
  readonly testID?: string | undefined;
}

/**
 * The way back over a page at a desk, in words. A phone has the round arrow instead (`ScreenHeader`'s
 * `onBack`, or the one over a picture).
 *
 *   <BackLink label="All places" onPress={goBack} />
 */
export function BackLink({ label, onPress, testID }: BackLinkProps) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      className={cn(
        "min-h-touch flex-row items-center gap-2 self-start rounded active:opacity-80",
        focusRingStyles,
      )}
      testID={testID}
    >
      <Icon name="arrow-left" />
      <Text weight="bold" tone="primary" className="web:hover:underline">
        {label}
      </Text>
    </Pressable>
  );
}
