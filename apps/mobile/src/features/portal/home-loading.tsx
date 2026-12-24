import { View } from "react-native";

import { Skeleton } from "@ampm/ui";

/**
 * A phone's home while it finds out whether a proposal waits for the client's answer. That card comes
 * before everything else, so nothing is drawn that its arrival would push from under a thumb.
 */
export function HomeLoading() {
  return (
    <View
      className="gap-4"
      testID="home-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading your hotels"
    >
      <Skeleton className="h-64 w-full rounded-xl" />
      <Skeleton className="h-48 w-full rounded-xl" />
    </View>
  );
}
