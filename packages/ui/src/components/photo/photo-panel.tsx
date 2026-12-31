import { View, type ViewProps } from "react-native";

import { cn } from "../../lib/cn";
import { Text } from "../text";

export interface PhotoPanelProps extends Omit<ViewProps, "children"> {
  /** What has no photograph yet: a hotel, a vendor, a design. */
  readonly name?: string | undefined;
  /** Too small for the name: its first letter stands for it, as an avatar does for a person. */
  readonly isSmall?: boolean | undefined;
  /** Size, aspect and corners: `h-40 w-full rounded`. */
  readonly className?: string;
  readonly testID?: string | undefined;
}

/** "L" for "The Leela Palace". */
const initialOf = (name: string): string => name.replace(/^the /iu, "").charAt(0).toUpperCase();

/**
 * What stands where a hotel, a vendor or a design has no photograph of its own: a panel one step in, with its name. Never
 * a sample photograph, which would show somebody else's building or work. The name is on the page already, so a screen
 * reader skips it here.
 *
 *   <PhotoPanel name={hotel.name} className="h-40 w-full rounded" />
 *   <PhotoPanel name={hotel.name} isSmall className="h-12 w-14 rounded" />
 */
export function PhotoPanel({
  name,
  isSmall = false,
  className,
  testID = "photo-panel",
  ...rest
}: PhotoPanelProps) {
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      className={cn(
        "items-center justify-center overflow-hidden bg-surface-inset p-4",
        (isSmall || !name) && "p-0",
        className,
      )}
      {...rest}
    >
      {name ? (
        <Text variant="heading" accessibilityRole="none" align="center" numberOfLines={3}>
          {isSmall ? initialOf(name) : name}
        </Text>
      ) : null}
    </View>
  );
}
