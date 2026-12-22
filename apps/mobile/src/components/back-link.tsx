import { Pressable } from "react-native";

import { Icon, Text, cn, focusRingStyles, pagePress, type PageHref } from "@ampm/ui";

export interface BackLinkProps {
  /** Where it goes: "All places", "Udaipur hotels". */
  readonly label: string;
  /** Its address, where it always leads to the same page; a real link in a browser. */
  readonly href?: PageHref | undefined;
  readonly onPress: () => void;
  readonly testID?: string | undefined;
}

/**
 * The way back over a page at a desk, in words. A phone has the round arrow instead (`ScreenHeader`'s
 * `onBack`, or the one over a picture).
 *
 *   <BackLink label="All places" onPress={goBack} />
 */
export function BackLink({ label, href, onPress, testID }: BackLinkProps) {
  return (
    <Pressable
      {...pagePress({ href, onPress })}
      accessibilityRole="link"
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
