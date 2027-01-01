import type { DestinationDetailView } from "@ampm/core";
import { Band, Photo, Screen, ScreenHeader, Stack, Text, placePhoto, useLayoutAt } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { FactRows } from "@/components/fact-rows";
import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";

import { DestinationHotels } from "./destination-hotels";
import { HelpMeChooseButton, useHotelPagePermissions } from "./hotel-actions";
import { NOT_WRITTEN_YET, placeWhere } from "./places.format";

/** What AMPM knows of the place; what nobody has written yet says so, with who to ask. */
function GoodToKnow({ place }: { readonly place: DestinationDetailView }) {
  return (
    <Panel title="Good to know">
      <FactRows
        items={[
          { key: "season", label: "When to go", value: place.bestSeason ?? NOT_WRITTEN_YET },
          { key: "travel", label: "Getting there", value: place.gettingThere ?? NOT_WRITTEN_YET },
        ]}
      />
    </Panel>
  );
}

/** The one thing to do from here, for an account that may ask: AMPM chooses with them, in a chat a demo doesn't have. */
function NotSure({ place }: { readonly place: DestinationDetailView }) {
  const { canRequest, isDemo } = useHotelPagePermissions();
  if (!canRequest || isDemo) return null;
  return (
    <Panel tone="ivory" title="Not sure which one?">
      <Text>Tell us your dates and guests. We’ll suggest three.</Text>
      <HelpMeChooseButton destinationId={place.id} />
    </Panel>
  );
}

export interface DestinationPageProps {
  readonly place: DestinationDetailView;
  readonly onBack: () => void;
}

/** One place (ADest): its name and what it is like, its picture across the window, its hotels and what is good to know. */
export function DestinationPage({ place, onBack }: DestinationPageProps) {
  const isDesk = useLayoutAt("lg");
  const line = place.description ?? (placeWhere(place) || undefined);
  return (
    <Screen width="bands" testID="destination">
      <Band columnClassName="pb-5.5 pt-4 lg:pb-11 lg:pt-10">
        <Stack gap={isDesk ? 2 : 1}>
          <BackLink label="All places" onPress={onBack} />
          <ScreenHeader size="hero" title={place.name} subtitle={line} />
        </Stack>
      </Band>
      <Photo name={placePhoto(place.name)} className="h-64 w-full rounded-none lg:h-112" />
      <Band columnClassName="pb-8 pt-7 lg:pb-12 lg:pt-12">
        <PageColumns
          main={<DestinationHotels place={place} />}
          side={
            <>
              <GoodToKnow place={place} />
              <NotSure place={place} />
            </>
          }
        />
      </Band>
    </Screen>
  );
}
