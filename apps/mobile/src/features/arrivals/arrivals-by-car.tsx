import type { WeddingCars } from "@ampm/core";
import { ListItem, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { changeWords, comingOn, rideTitle } from "@/features/cars/cars.format";
import { RingButton } from "@/features/guest-calls/ring-button";
import { JourneyNews } from "@/features/travel/journey-news";
import { newsOf, timeWords } from "@/features/travel/travel.format";

import { seenWords } from "./arrivals.format";
import { carArrivals, type Arriving, type CarArrival, type CarParty } from "./arriving";

interface PartyProps {
  readonly party: CarParty;
  readonly onOpen: (journeyId: string) => void;
}

/** Those of one household in it: who they are, when they come, and that they are here or late. */
function Party({ party, onOpen }: PartyProps) {
  const { name, arriving } = party;
  const people = comingOn(party);
  if (people.length === 0) return null;
  const journey = arriving?.journey;
  const change = people.map(changeWords).find((words) => words !== null);
  const hasNews = journey !== undefined && newsOf([journey]).length > 0;
  return (
    <ListItem
      title={`${name}, ${people.length}`}
      subtitle={people.map((person) => person.name).join(", ")}
      trailing={arriving ? <Text weight="bold">{timeWords(arriving.at)}</Text> : undefined}
      trailingAlign="start"
      footer={
        hasNews || change ? (
          <>
            {journey ? <JourneyNews journeys={[journey]} /> : null}
            {change ? <StatusChip label={change} tone="warning" size="sm" /> : null}
          </>
        ) : undefined
      }
      onPress={journey && (() => onOpen(journey.id))}
      testID={`car-party-${party.key}`}
    />
  );
}

/** A car, whom it waits for, and its driver's number. */
function OneCar({ own, parties, onOpen }: CarArrival & Pick<PartyProps, "onOpen">) {
  const { car, ride } = own;
  return (
    <Stack gap={1} className="py-3" testID={`car-arrival-${ride.id}`}>
      <Row gap={3} align="center" justify="between">
        <Stack gap={0} className="min-w-0 flex-1">
          <Text weight="extrabold">{rideTitle(own)}</Text>
          <Text tone="muted" className="text-md">
            {[car.driverName, seenWords(parties)].filter(Boolean).join(". ")}
          </Text>
        </Stack>
        <RingButton
          name={car.driverName ?? `the driver of ${car.name}`}
          phone={car.driverPhone}
          isSign
          testID={`car-ring-${ride.id}`}
        />
      </Row>
      <Stack gap={2} className="pt-1">
        {parties.map((party) => (
          <Party key={party.key} party={party} onOpen={onOpen} />
        ))}
      </Stack>
      {ride.notes ? <Text tone="muted">{ride.notes}</Text> : null}
    </Stack>
  );
}

export interface ArrivalsByCarProps extends Pick<PartyProps, "onOpen"> {
  readonly date: string;
  readonly cars: WeddingCars;
  readonly arriving: readonly Arriving[];
}

/**
 * Whom each car waits for on one day (AC-11.3): its driver, how many of its people are here, and which household is late.
 *
 *   <ArrivalsByCar {...{ date, cars, arriving }} onOpen={open} />
 */
export function ArrivalsByCar({ date, cars, arriving, onOpen }: ArrivalsByCarProps) {
  const own = carArrivals(date, cars, arriving);
  return (
    <Panel title="By car" testID="arrivals-by-car">
      {own.length === 0 ? <Text tone="muted">No car meets anybody this day.</Text> : null}
      <RowList>
        {own.map((each) => (
          <OneCar key={each.own.ride.id} {...each} onOpen={onOpen} />
        ))}
      </RowList>
    </Panel>
  );
}
