import { View } from "react-native";

import type { WeddingCars } from "@ampm/core";
import { Card, ListItem, Row, Section, Text } from "@ampm/ui";

import { RingButton } from "@/components/ring-button";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { changeWords, comingOn } from "@/features/cars/cars.format";
import { JourneyNews } from "@/features/travel/journey-news";
import { timeWords } from "@/features/travel/travel.format";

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
  return (
    <ListItem
      tone="plain"
      title={`${name}, ${people.length}`}
      titleLines={2}
      subtitle={people.map((person) => person.name).join(", ")}
      subtitleLines={4}
      footer={
        <>
          {journey ? <JourneyNews journeys={[journey]} /> : null}
          {change ? <StatusMark label={change} tone="danger" /> : null}
        </>
      }
      trailing={
        arriving ? (
          <Text weight="semibold" tone="primary" className="text-md tabular-nums">
            {timeWords(arriving.at)}
          </Text>
        ) : undefined
      }
      trailingAlign="start"
      onPress={journey && (() => onOpen(journey.id))}
      showChevron={false}
      testID={`car-party-${party.key}`}
    />
  );
}

/** A car, whom it waits for, and its driver's number. */
function OneCar({ own, parties, onOpen }: CarArrival & Pick<PartyProps, "onOpen">) {
  const { car, ride } = own;
  return (
    <Card padding="none" className="gap-3 px-5 py-4.5" testID={`car-arrival-${ride.id}`}>
      <Row gap={3} align="center" justify="between">
        <View className="min-w-0 flex-1">
          <View className="flex-row flex-wrap items-baseline gap-x-3">
            <Text variant="heading" aria-level={3} className="shrink text-2xl lg:text-2xl">
              {car.name}
            </Text>
            <Text weight="semibold" tone="primary" className="text-md tabular-nums">
              {ride.time}
            </Text>
          </View>
          <Text className="text-sm">
            {[car.driverName, seenWords(parties)].filter(Boolean).join(". ")}
          </Text>
        </View>
        <RingButton
          name={car.driverName ?? `the driver of ${car.name}`}
          phone={car.driverPhone}
          isSign
          testID={`car-ring-${ride.id}`}
        />
      </Row>
      <RowList>
        {parties.map((party) => (
          <Party key={party.key} party={party} onOpen={onOpen} />
        ))}
      </RowList>
      {ride.notes ? <Text className="text-sm">{ride.notes}</Text> : null}
    </Card>
  );
}

export interface ArrivalsByCarProps extends Pick<PartyProps, "onOpen"> {
  readonly date: string;
  readonly cars: WeddingCars;
  readonly arriving: readonly Arriving[];
}

/**
 * Whom each car waits for on one day (AC-11.3), each on a quiet panel as ATravel has its cars: its driver, how many of its
 * people are here, and which household is late.
 *
 *   <ArrivalsByCar {...{ date, cars, arriving }} onOpen={open} />
 */
export function ArrivalsByCar({ date, cars, arriving, onOpen }: ArrivalsByCarProps) {
  const own = carArrivals(date, cars, arriving);
  return (
    <Section title="By car" testID="arrivals-by-car">
      {own.length === 0 ? <Text className="text-md">No car meets anybody this day.</Text> : null}
      <View role="list" className="gap-3">
        {own.map((each) => (
          <View key={each.own.ride.id} role="listitem">
            <OneCar {...each} onOpen={onOpen} />
          </View>
        ))}
      </View>
    </Section>
  );
}
