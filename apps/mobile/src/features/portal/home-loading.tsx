import { View } from "react-native";

import { Skeleton } from "@ampm/ui";

/**
 * The home until it knows what the client has kept and asked, which decides what it opens with: nothing is drawn that
 * the answer would push from under a thumb. The title, the search card and the first rows, in their places.
 */
export function HomeLoading() {
  return (
    <View
      className="gap-6 md:gap-9 lg:gap-11"
      testID="home-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading your hotels"
    >
      <Skeleton className="h-12 w-64 rounded md:h-18 md:w-112" />
      <Skeleton className="h-52 w-full rounded-md md:h-20" />
      <Skeleton className="h-64 w-full rounded-md" />
    </View>
  );
}
