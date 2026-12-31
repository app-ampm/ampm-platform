import { View } from "react-native";

import { Card, Row, Text, Photo } from "@ampm/ui";

/**
 * What opens the team's home when nobody waits and no list holds anything.
 *
 *   <EveryoneAnswered />
 */
export function EveryoneAnswered() {
  return (
    <Card tone="peacock" className="p-5 md:px-7 md:py-6" testID="home-all-answered">
      <Row gap={4} align="center" justify="between">
        <View className="min-w-0 flex-1 gap-2">
          <Text variant="heading" accessibilityRole="header" className="md:text-3xl">
            Everyone has an answer
          </Text>
          <Text weight="semibold">Nobody is waiting on us right now.</Text>
        </View>
        <Photo name="tree2" className="h-24 w-20 shrink-0 rounded md:h-36 md:w-32" />
      </Row>
    </Card>
  );
}
