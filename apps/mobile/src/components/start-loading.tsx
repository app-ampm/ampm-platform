import { Skeleton, Stack, Text, useDelayed } from "@ampm/ui";

/**
 * The app before its first page, while it learns who is signed in: nothing for a moment, which is all it
 * usually takes, then the wordmark and what is happening, so a slow connection never looks like a broken
 * app. The page itself draws its own skeleton once it opens.
 *
 *   if (consent.isPending) return <StartLoading />;
 */
export function StartLoading() {
  const isSlow = useDelayed();
  if (!isSlow) return null;
  return (
    <Stack gap={4} align="center" justify="center" className="flex-1 px-4.5" testID="start-loading">
      <Text variant="wordmark" aria-hidden>
        AMPM
      </Text>
      <Skeleton shape="text" className="w-32" />
      <Text tone="muted" accessibilityLiveRegion="polite">
        Opening AMPM…
      </Text>
    </Stack>
  );
}
