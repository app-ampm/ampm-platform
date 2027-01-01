import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { useClientWeddings, useHotels } from "@ampm/api-client";
import type { DemoContactKind, MeResponse } from "@ampm/core";
import {
  Button,
  Grid,
  Link,
  Screen,
  ScreenHeader,
  Section,
  SectionError,
  Skeleton,
  useLayoutAt,
} from "@ampm/ui";

import { PushOfferCard } from "@/features/notifications/push/push-offer-card";
import { ownWeddingHref } from "@/features/own-weddings/own-wedding.format";
import { usePageLink } from "@/navigation/use-page-link";

import { HomeSavedHotels } from "../portal/home-saved-hotels";
import { firstName } from "../portal/portal.format";
import { useYourHotels } from "../portal/use-your-hotels";
import { DemoContactSheet } from "./demo-contact-sheet";
import { DemoHotelCard } from "./demo-hotel-card";
import { DemoLimits } from "./demo-limits";
import { DemoTalk } from "./demo-talk";
import { demoLine, hotelsTitle } from "./demo.format";

export interface DemoHomeProps {
  readonly me: MeResponse;
  readonly tabBar?: ReactNode;
}

/** The home shows the first six; the demo's search has them all. */
const SHOWN = 6;

/** The real hotels AMPM chose for the demo, with what a night costs there. */
function DemoHotels() {
  const hotels = useHotels();
  const isDesk = useLayoutAt("md");
  if (hotels.isPending) {
    return (
      <View testID="demo-hotels-loading" accessible accessibilityLabel="Loading the demo hotels">
        <Skeleton className="h-80 w-full rounded-md" />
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
  if (hotels.items.length === 0) return null;
  return (
    <Section
      title={hotelsTitle(hotels.items)}
      lead="These prices are a guide. With a plan you see every hotel, and we check your dates."
      trailing={
        <Link
          href="/hotels"
          variant="standalone"
          accessibilityLabel="See all the demo hotels"
          testID="demo-hotels-link"
        >
          See all
        </Link>
      }
    >
      <Grid columns={{ base: 1, md: 2, lg: 3 }} gap={isDesk ? 6 : 5} testID="demo-hotels">
        {hotels.items.slice(0, SHOWN).map((hotel) => (
          <DemoHotelCard key={hotel.id} hotel={hotel} />
        ))}
      </Grid>
    </Section>
  );
}

/** The way into the sample wedding (D-316): the page's one gold button, while there is one to look around. */
function SampleWeddingButton({ weddingId }: { readonly weddingId: string }) {
  const link = usePageLink();
  const isDesk = useLayoutAt("md");
  return (
    <Button
      size="lg"
      fullWidth={!isDesk}
      {...link(ownWeddingHref(weddingId))}
      testID="demo-sample-wedding"
    >
      See the sample wedding
    </Button>
  );
}

/**
 * The demo prospect's home (DM-01, ADemo): the real hotels AMPM chose, one to a place, the sample wedding, what they kept,
 * what the demo opens and what it leaves out, and the call to talk it over. A prospect cannot buy the plan themselves:
 * AMPM converts them when they are ready (Flow 1), so the payment page never shows here.
 *
 *   <DemoHome me={me} tabBar={tabBar} />
 */
export function DemoHome({ me, tabBar }: DemoHomeProps) {
  const [asking, setAsking] = useState<DemoContactKind | null>(null);
  const hotels = useHotels().items;
  const sample = useClientWeddings().data?.items[0];
  const saved = useYourHotels(false).saved;
  const first = firstName(me.principal.name);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          size="display"
          title={first ? `Have a look around, ${first}` : "Have a look around"}
          subtitle={demoLine(hotels, sample !== undefined)}
          actions={sample ? <SampleWeddingButton weddingId={sample.id} /> : undefined}
        />
      }
      testID="demo-home"
    >
      <View className="gap-9 lg:gap-11">
        <DemoHotels />
        <HomeSavedHotels saved={saved} />
        <DemoLimits hasSample={sample !== undefined} />
        <DemoTalk onAsk={setAsking} isMain={sample === undefined} />
        <PushOfferCard />
      </View>
      <DemoContactSheet kind={asking} onClose={() => setAsking(null)} />
    </Screen>
  );
}
