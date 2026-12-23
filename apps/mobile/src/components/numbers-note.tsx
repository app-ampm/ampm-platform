import { View } from "react-native";

import { Icon, Text } from "@ampm/ui";

export interface NumbersNoteProps {
  readonly children: string;
  readonly testID?: string | undefined;
}

/**
 * What some numbers add up to, in a well under their bars (Admin-Reports).
 *
 *   <NumbersNote>12 leads in all: 9 still open, 2 now clients and 1 closed.</NumbersNote>
 */
export function NumbersNote({ children, testID }: NumbersNoteProps) {
  return (
    <View
      className="mt-2 flex-row items-start gap-3 rounded-md bg-surface-inset px-4 py-3"
      testID={testID}
    >
      <Icon name="info" size="md" className="text-primary" />
      <Text weight="semibold" className="min-w-0 flex-1 text-md">
        {children}
      </Text>
    </View>
  );
}
