import { useRouter } from "expo-router";

import { Button, GlassPanel, Icon, Text } from "@ampm/ui";

/**
 * The way into the demo's hotels: base glass with an outlined Browse, so Request a call stays the
 * screen's one gold action. It names the demo set, not "all hotels", which the demo does not reach.
 *
 *   <DemoHotelsEntry />
 */
export function DemoHotelsEntry() {
  const router = useRouter();
  return (
    <GlassPanel
      className="flex-row items-center gap-3 rounded-full p-1.5 pl-4"
      testID="demo-hotels"
    >
      <Icon name="hotel" tone="muted" />
      <Text weight="semibold" tone="primary" numberOfLines={1} className="flex-1">
        Browse the demo hotels
      </Text>
      <Button
        variant="secondary"
        accessibilityLabel="Browse the demo hotels"
        onPress={() => router.push("/hotels")}
      >
        Browse
      </Button>
    </GlassPanel>
  );
}
