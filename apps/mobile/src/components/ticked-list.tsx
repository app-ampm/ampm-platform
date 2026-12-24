import { View } from "react-native";

import { Icon, Row, Text } from "@ampm/ui";

export interface TickedListProps {
  readonly items: readonly string[];
  readonly testID?: string | undefined;
}

/**
 * What something holds, a line each with a tick: what is in a vendor's price. Nothing for an empty one.
 *
 *   <TickedList items={price.inclusions} />
 */
export function TickedList({ items, testID }: TickedListProps) {
  if (items.length === 0) return null;
  return (
    <View role="list" className="gap-1.5" testID={testID}>
      {items.map((item, index) => (
        // Two lines may read the same, and none of them has a name of its own.
        <Row key={index} gap={2} align="start" role="listitem">
          <Icon name="check" size="sm" className="mt-1" />
          <Text className="min-w-0 flex-1">{item}</Text>
        </Row>
      ))}
    </View>
  );
}
