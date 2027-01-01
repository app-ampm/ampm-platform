import { View } from "react-native";

import { Skeleton, Stack, Text, useDelayed, Wordmark } from "@ampm/ui";

import { useStartPictureStays } from "@/lib/start-picture";

/**
 * The app before its first page, while it learns who is signed in: nothing for a moment, which is all it
 * usually takes, then the wordmark and what is happening, so a slow connection never looks like a broken
 * app. The page itself draws its own skeleton once it opens. In a browser the picture of `public/index.html`, which
 * says the same, stays over it until then.
 *
 *   if (consent.isPending) return <StartLoading />;
 */
export function StartLoading() {
  useStartPictureStays();
  const isSlow = useDelayed();
  if (!isSlow) return null;
  return (
    <Stack gap={4} align="center" justify="center" className="flex-1 px-4.5" testID="start-loading">
      <View aria-hidden>
        <Wordmark />
      </View>
      <Skeleton shape="text" className="w-32" />
      <Text tone="muted" accessibilityLiveRegion="polite">
        Opening AMPM…
      </Text>
    </Stack>
  );
}
