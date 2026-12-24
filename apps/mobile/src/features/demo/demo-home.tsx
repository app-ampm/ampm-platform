import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { useHotels } from "@ampm/api-client";
import type { DemoContactKind, HotelView, MeResponse } from "@ampm/core";
import {
  Button,
  Grid,
  Link,
  Row,
  Screen,
  ScreenHeader,
  SectionError,
  Skeleton,
  Stack,
} from "@ampm/ui";

import { PushOfferCard } from "@/features/notifications/push/push-offer-card";
import { useWindowClass } from "@/navigation/use-window-class";

import { greeting } from "../portal/portal.format";
import { useYourHotels } from "../portal/use-your-hotels";
import { YourHotelsArches } from "../portal/your-hotels-arches";
import { YourHotelsCard } from "../portal/your-hotels-card";
import { DemoContactSheet } from "./demo-contact-sheet";
import { DemoHotelCard } from "./demo-hotel-card";
import { DemoOffer } from "./demo-offer";
import { demoTitle } from "./demo.format";

export interface DemoHomeProps {
  readonly me: MeResponse;
  readonly tabBar?: ReactNode;
}

/** The home shows the first six; the demo's search has them all. */
const SHOWN = 6;

interface TalkProps {
  readonly onAsk: (kind: DemoContactKind) => void;
  readonly isWide: boolean;
}

/** The demo's gold action and the question beside it (Flow 1's call, 15 to 20 minutes). */
function Talk({ onAsk, isWide }: TalkProps) {
  return (
    <Row gap={3} wrap testID="demo-talk" className={isWide ? "" : "w-full"}>
      <Button
        icon="video"
        size="lg"
        fullWidth={!isWide}
        onPress={() => onAsk("call")}
        className={isWide ? "" : "w-full"}
        testID="demo-talk-call"
      >
        {isWide ? "Book a Zoom call" : "Book a 15-minute Zoom call"}
      </Button>
      <Button
        variant="secondary"
        icon="message"
        size="lg"
        fullWidth={!isWide}
        onPress={() => onAsk("question")}
        className={isWide ? "" : "w-full"}
        testID="demo-talk-question"
      >
        Ask a question
      </Button>
    </Row>
  );
}

function DemoHotels({ hotels }: { readonly hotels: readonly HotelView[] }) {
  return (
    <Stack gap={4}>
      <Grid columns={{ base: 1, md: 2, lg: 3 }} gap={3.5} testID="demo-hotels">
        {hotels.slice(0, SHOWN).map((hotel) => (
          <DemoHotelCard key={hotel.id} hotel={hotel} />
        ))}
      </Grid>
      <Link href="/hotels" variant="standalone" testID="demo-hotels-link">
        Search the demo hotels
      </Link>
    </Stack>
  );
}

function HotelsSection() {
  const hotels = useHotels();
  if (hotels.isPending) {
    return (
      <View testID="demo-hotels-loading" accessible accessibilityLabel="Loading the demo hotels">
        <Skeleton className="h-80 w-full rounded-xl" />
      </View>
    );
  }
  if (hotels.isError) {
    return (
      <SectionError
        title="Couldn’t load the demo hotels"
        error={hotels.error}
        onRetry={() => void hotels.refetch()}
      />
    );
  }
  return hotels.items.length > 0 ? <DemoHotels hotels={hotels.items} /> : null;
}

function YourDemoHotels({ isWide }: { readonly isWide: boolean }) {
  const yours = useYourHotels(false);
  if (yours.hotels.length === 0) return null;
  return isWide ? <YourHotelsCard yours={yours} /> : <YourHotelsArches yours={yours} />;
}

/**
 * The demo prospect's home (DM-01, App-Demo and Portal-Demo): the real hotels AMPM chose, one to a card,
 * what they kept, a sample wedding to look around, what the real thing costs and the call to talk it over. A prospect cannot buy the plan
 * themselves: AMPM converts them when they are ready (Flow 1), so the payment page never shows here.
 *
 *   <DemoHome me={me} tabBar={tabBar} />
 */
export function DemoHome({ me, tabBar }: DemoHomeProps) {
  const { isWide } = useWindowClass();
  const [asking, setAsking] = useState<DemoContactKind | null>(null);
  const title = demoTitle(useHotels().items);
  const talk = <Talk onAsk={setAsking} isWide={isWide} />;
  const header = isWide ? (
    <ScreenHeader
      size="display"
      title={title}
      subtitle="Members see every hotel, and we check your dates with the hotel for you."
      actions={talk}
    />
  ) : (
    <ScreenHeader eyebrow={greeting(me.principal.name)} title={title} />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header} testID="demo-home">
      <HotelsSection />
      <YourDemoHotels isWide={isWide} />
      <DemoOffer />
      <PushOfferCard />
      {isWide ? null : talk}
      <DemoContactSheet kind={asking} onClose={() => setAsking(null)} />
    </Screen>
  );
}
