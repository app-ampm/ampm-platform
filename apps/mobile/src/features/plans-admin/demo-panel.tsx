import { useRouter } from "expo-router";
import { View } from "react-native";

import { Panel } from "@/components/panel";
import { useHotelDemoSet } from "@ampm/api-client";
import type { HotelDemoSetHotel } from "@ampm/core";
import { Artwork, Button, Row, sceneFor, SectionError, Skeleton, Text } from "@ampm/ui";

import { demoLimitsText } from "./plan-admin.format";

const TITLE = "What a demo shows";

/** One hotel of the demo: a drawing of its place, the place, the hotel. */
function DemoPlace({ hotel }: { readonly hotel: HotelDemoSetHotel }) {
  return (
    <View role="listitem" className="min-w-28 flex-1">
      <Artwork
        name={sceneFor(hotel.destinationName, hotel.hotelId)}
        className="h-24 w-full rounded"
      />
      <Text weight="extrabold" className="mt-2">
        {hotel.destinationName}
      </Text>
      <Text variant="bodySmall" tone="muted">
        {hotel.name}
      </Text>
    </View>
  );
}

function DemoPlaces({ hotels }: { readonly hotels: readonly HotelDemoSetHotel[] }) {
  if (hotels.length === 0) {
    return <Text tone="muted">No hotels yet, so a demo has nothing to show.</Text>;
  }
  return (
    <Row gap={2.5} wrap align="start" accessibilityRole="list">
      {hotels.map((hotel) => (
        <DemoPlace key={hotel.hotelId} hotel={hotel} />
      ))}
    </Row>
  );
}

/**
 * What someone sees in a demo before they pay (Admin-Plans): the hotels chosen for it and how many it
 * may hold. They are changed on the Hotels page; the numbers are in Rules.
 *
 *   <DemoPanel />
 */
export function DemoPanel() {
  const router = useRouter();
  const demo = useHotelDemoSet();
  if (demo.isError) {
    return <SectionError title={TITLE} error={demo.error} onRetry={() => void demo.refetch()} />;
  }
  return (
    <Panel title={TITLE} className="grow" testID="plans-demo">
      {demo.isPending ? <Skeleton className="h-36 w-full" testID="plans-demo-loading" /> : null}
      {demo.data ? (
        <>
          <DemoPlaces hotels={demo.data.hotels} />
          <Text tone="muted" className="text-md">
            {demoLimitsText(demo.data.limits)}
          </Text>
          <Row>
            <Button
              variant="secondary"
              size="sm"
              onPress={() => router.push("/hotels-admin")}
              testID="plans-demo-change"
            >
              Change it on the Hotels page
            </Button>
          </Row>
        </>
      ) : null}
    </Panel>
  );
}
